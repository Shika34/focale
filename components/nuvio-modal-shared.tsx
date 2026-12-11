"use client";

import { useEffect, useRef, useState, type InputHTMLAttributes, type RefObject } from "react";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import {
  NuvioApi,
  type NuvioProfile,
  validateNuvioCredentials,
} from "@/lib/nuvio-api";
import type { DebridKeyCheck } from "@/lib/debrid-key-test";
import { preflightManifests } from "@/lib/manifest-preflight";

/** Énumération française : « a », « a et b », « a, b et c ». */
export function formatFrenchList(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} et ${items[items.length - 1]}`;
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(", ");

/**
 * Gestion accessible d'une boîte de dialogue modale :
 * - focus initial et restauration du focus à la fermeture ;
 * - blocage du défilement de l'arrière-plan ;
 * - fermeture par Échap (lorsque `canClose` est vrai) ;
 * - piège de focus clavier (`Tab` / `Shift+Tab`) confiné dans `dialogRef`.
 */
export function useModalDialog({
  dialogRef,
  initialFocusRef,
  fallbackFocusRef,
  onClose,
  canClose = true,
}: {
  dialogRef: RefObject<HTMLElement | null>;
  initialFocusRef?: RefObject<HTMLElement | null>;
  fallbackFocusRef?: RefObject<HTMLElement | null>;
  onClose: () => void;
  canClose?: boolean;
}) {
  const onCloseRef = useRef(onClose);
  const canCloseRef = useRef(canClose);

  useEffect(() => {
    onCloseRef.current = onClose;
    canCloseRef.current = canClose;
  }, [onClose, canClose]);

  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    (
      initialFocusRef?.current ??
      fallbackFocusRef?.current ??
      dialogRef.current?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR)
    )?.focus();

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (canCloseRef.current) {
          event.preventDefault();
          onCloseRef.current();
        }
        return;
      }

      if (event.key !== "Tab" || !dialogRef.current) return;

      const focusables = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      ).filter((el) => el.offsetParent !== null || el === document.activeElement);

      if (focusables.length === 0) return;

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;

      if (event.shiftKey) {
        if (active === first || !dialogRef.current.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !dialogRef.current.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus();
    };
    // Montage unique de la modale : les refs gardent les dernières valeurs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

export interface LoadedNuvioSession {
  email: string;
  password: string;
  token: string;
  userId: string;
  profiles: NuvioProfile[];
}

/**
 * Charge en lecture seule (`login` + `getProfiles`) les profils d'un compte
 * Nuvio dès qu'un email valide et un mot de passe (6+ car.) sont saisis.
 * Ne crée jamais de compte pendant la frappe et ignore les réponses obsolètes.
 */
export function useNuvioProfilesLoader({
  active,
  email,
  password,
  onLoaded,
}: {
  active: boolean;
  email: string;
  password: string;
  onLoaded?: (session: LoadedNuvioSession) => void;
}) {
  const [loadedSession, setLoadedSession] = useState<LoadedNuvioSession | null>(null);
  const [loadingProfiles, setLoadingProfiles] = useState(false);
  const seqRef = useRef(0);
  const onLoadedRef = useRef(onLoaded);

  useEffect(() => {
    onLoadedRef.current = onLoaded;
  }, [onLoaded]);

  useEffect(() => {
    if (!active) return;
    const cleanEmail = email.trim();
    if (validateNuvioCredentials(cleanEmail, password) !== null) return;
    if (
      loadedSession &&
      loadedSession.email === cleanEmail &&
      loadedSession.password === password
    ) {
      return;
    }

    const seq = ++seqRef.current;
    const timer = setTimeout(async () => {
      setLoadingProfiles(true);
      try {
        const auth = await NuvioApi.login(cleanEmail, password);
        if (seqRef.current !== seq) return;
        const profiles = await NuvioApi.getProfiles(auth.token).catch(() => [] as NuvioProfile[]);
        if (seqRef.current !== seq) return;

        const session: LoadedNuvioSession = {
          email: cleanEmail,
          password,
          token: auth.token,
          userId: auth.userId,
          profiles,
        };
        setLoadedSession(session);
        onLoadedRef.current?.(session);
      } catch {
        // Identifiants incomplets, erronés ou compte pas encore créé : on reste
        // silencieux, la validation complète se fait au clic sur le bouton d'action.
      } finally {
        if (seqRef.current === seq) {
          setLoadingProfiles(false);
        }
      }
    }, 650);

    return () => {
      clearTimeout(timer);
      if (seqRef.current === seq) {
        seqRef.current += 1;
        setLoadingProfiles(false);
      }
    };
  }, [active, email, password, loadedSession]);

  const currentSession =
    loadedSession && loadedSession.email === email.trim() && loadedSession.password === password
      ? loadedSession
      : null;

  return {
    currentSession,
    loadingProfiles,
    setLoadedSession,
  };
}

interface PasswordInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  inputRef?: RefObject<HTMLInputElement | null>;
  revealLabel: string;
  hideLabel: string;
}

/** Champ secret (mot de passe ou clé API) avec bouton afficher/masquer accessible. */
export function PasswordInput({
  inputRef,
  revealLabel,
  hideLabel,
  className,
  ...rest
}: PasswordInputProps) {
  const [revealed, setRevealed] = useState(false);

  return (
    <div className="relative">
      <input
        ref={inputRef}
        type={revealed ? "text" : "password"}
        className={
          className ??
          "w-full pl-3.5 pr-11 py-2.5 rounded-xl bg-surface border border-surface-border text-mist-100 text-sm placeholder-mist-500 focus:border-gold-500 focus:outline-hidden disabled:opacity-60"
        }
        {...rest}
      />
      <button
        type="button"
        onClick={() => setRevealed((current) => !current)}
        aria-label={revealed ? hideLabel : revealLabel}
        className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-lg text-mist-400 hover:text-mist-100 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-gold-400/70"
      >
        {revealed ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  );
}

/**
 * Contrôle réseau d'un lien de manifest saisi par l'utilisateur (Lumio,
 * StreamFusion, Bingecat, ou AIO Metadata en saisie manuelle).
 */
export function ManifestVerifyControl({
  name,
  rawUrl,
  resolveUrl,
  invalidMessage,
  allowCopy = false,
}: {
  name: string;
  rawUrl: string;
  resolveUrl: (raw: string) => string;
  invalidMessage: string;
  allowCopy?: boolean;
}) {
  const [checked, setChecked] = useState<{
    raw: string;
    status: "checking" | "verified" | "error";
    url?: string;
    error?: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const seqRef = useRef(0);

  const trimmed = rawUrl.trim();
  const active = checked?.raw === trimmed ? checked : null;

  if (!trimmed) return null;

  const verify = async () => {
    const resolved = resolveUrl(trimmed);
    if (!resolved) {
      setChecked({ raw: trimmed, status: "error", error: invalidMessage });
      return;
    }

    const seq = ++seqRef.current;
    setChecked({ raw: trimmed, status: "checking" });

    try {
      const { ready, failed } = await preflightManifests([{ name, url: resolved }]);
      if (seqRef.current !== seq) return;
      if (ready.length > 0) {
        setChecked({ raw: trimmed, status: "verified", url: resolved });
      } else {
        const reason = failed[0]?.reason;
        setChecked({
          raw: trimmed,
          status: "error",
          error: reason
            ? `Impossible de valider ce lien ${name} (${reason}). Vérifiez que vous avez copié l'adresse complète du manifest.`
            : `Impossible de valider ce lien ${name}. Vérifiez que vous avez copié l'adresse complète du manifest.`,
        });
      }
    } catch {
      if (seqRef.current !== seq) return;
      setChecked({
        raw: trimmed,
        status: "error",
        error: `La vérification du lien ${name} a échoué. Vérifiez votre connexion, puis réessayez.`,
      });
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={verify}
          disabled={active?.status === "checking"}
          className="inline-flex min-h-[40px] items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-sage-300 bg-sage-500/10 border border-sage-500/30 hover:bg-sage-500/20 disabled:opacity-60 disabled:cursor-wait focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-sage-400/70 transition-colors"
        >
          {active?.status === "checking" && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          <span>
            {active?.status === "checking" ? "Vérification…" : `Vérifier mon lien ${name}`}
          </span>
        </button>
        {allowCopy && active?.status === "verified" && active.url && (
          <button
            type="button"
            onClick={() => {
              navigator.clipboard
                .writeText(active.url!)
                .then(() => {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                })
                .catch(() => undefined);
            }}
            className="min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold text-gold-300 bg-gold-500/10 border border-gold-500/30 hover:bg-gold-500/20 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-gold-400/70 transition-colors"
          >
            {copied ? "Copié !" : "Copier le lien"}
          </button>
        )}
      </div>
      {active?.status === "verified" && active.url && (
        <p role="status" className="text-xs text-sage-300 break-all">
          Lien {name} validé : {active.url}
        </p>
      )}
      {active?.status === "error" && active.error && (
        <p role="alert" className="text-xs text-red-300 leading-relaxed">
          {active.error}
        </p>
      )}
    </div>
  );
}

/**
 * Test d'une clé de débrideur, affiché sous le champ de saisie (AllDebrid et
 * Premiumize : Real-Debrid bloque les appels depuis le navigateur).
 */
export function DebridKeyTest({
  apiKey,
  label,
  hint,
  check,
}: {
  apiKey: string;
  label: string;
  hint: string;
  check: (apiKey: string) => Promise<DebridKeyCheck>;
}) {
  const [tested, setTested] = useState<{ key: string; check: DebridKeyCheck } | null>(null);
  const [testing, setTesting] = useState(false);
  const key = apiKey.trim();

  const result = tested?.key === key ? tested.check : null;

  if (!key) {
    return null;
  }

  const run = async () => {
    setTesting(true);
    setTested({ key, check: await check(key) });
    setTesting(false);
  };

  const resultColor =
    result?.status === "valid"
      ? "text-sage-300"
      : result?.status === "invalid"
        ? "text-red-300"
        : "text-gold-300";

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={run}
        disabled={testing}
        className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-surface-border bg-surface px-4 py-2 text-xs font-bold text-mist-200 hover:bg-surface-hover disabled:opacity-60 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-gold-400/70 transition-colors"
      >
        {testing ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <CheckCircle2 className="w-3.5 h-3.5 text-gold-400" />
        )}
        {testing ? "Vérification…" : `Tester ma clé ${label}`}
      </button>
      <p className="text-[11px] text-mist-500 leading-relaxed">
        {hint} Votre clé n&apos;est envoyée qu&apos;à {label}.
      </p>
      {result && (
        <p
          role="status"
          className={`text-[11px] leading-relaxed flex items-start gap-1.5 ${resultColor}`}
        >
          {result.status === "valid" ? (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          )}
          <span>{result.message}</span>
        </p>
      )}
    </div>
  );
}
