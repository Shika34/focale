"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import collectionCounts from "@/lib/collection-counts.json";
import {
  X,
  Aperture,
  Sparkles,
  Key,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Lock,
  Loader2,
  Tv,
  Mail,
  ArrowLeft,
  ArrowRight,
  UserPlus,
  BookOpen,
  HelpCircle,
  Star,
} from "lucide-react";
import { SITE } from "@/lib/site";
import {
  MAX_PROFILES,
  NuvioApi,
  authErrorMessage,
  profileTargetIssue,
  validateNuvioCredentials,
} from "@/lib/nuvio-api";
import {
  buildLumioUrl,
  buildProvidedManifestUrl,
  buildStreamFusionUrl,
  debridNames,
  debridUsableBy,
} from "@/lib/manifest-urls";
import { spotlightArtVersion, versionSpotlightArt } from "@/lib/spotlight-art";
import {
  attachBingecatRows,
  bingecatRows,
  normaliseBingecatManifestUrl,
  type BingecatManifest,
} from "@/lib/bingecat";
import {
  checkAlldebridKey,
  checkPremiumizeKey,
} from "@/lib/debrid-key-test";
import { PROVIDER_GUIDES, type ProviderGuide } from "@/lib/provider-guides";
import { preflightManifests } from "@/lib/manifest-preflight";
import {
  addonHost,
  effectiveProfileKeys,
  extractProfileAddons,
  FOCALE_ADDONS,
  RETIRED_ADDONS,
} from "@/lib/focale-addons";
import type { AddonsSnapshot } from "@/lib/addons-backup";
import { AddonsUndoPanel } from "@/components/AddonsUndoPanel";
import {
  DebridKeyTest,
  formatFrenchList,
  ManifestVerifyControl,
  PasswordInput,
  useModalDialog,
  useNuvioProfilesLoader,
} from "@/components/nuvio-modal-shared";

interface NuvioConfiguratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Bascule directe vers la fenêtre de mise à jour rapide pour un profil déjà configuré. */
  onSwitchToUpdate?: () => void;
}

type ViewState = "form" | "installing" | "success";
type WizardStep = 1 | 2 | 3 | 4;


/** Débrideurs configurables à l'étape 2, dans l'ordre d'affichage des pilules. */
const DEBRID_TABS = [
  { id: "torbox", label: "TorBox", badge: "Recommandé" },
  { id: "alldebrid", label: "AllDebrid", badge: "FR" },
  { id: "realdebrid", label: "Real-Debrid" },
  { id: "premiumize", label: "Premiumize" },
] as const;

type DebridTabId = (typeof DEBRID_TABS)[number]["id"];

interface GuideFieldProps {
  label: string;
  description: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
  guide: ProviderGuide;
  /** Champ masqué (clés API). */
  secret?: boolean;
  /** Badge discret optionnel à côté du titre. */
  badge?: string;
  /** Contenu additionnel affiché sous le champ une fois la question répondue. */
  children?: ReactNode;
}

/** Question « Avez-vous déjà un compte ? » posée avant chaque champ. */
function AccountQuestion({
  question,
  onAnswer,
}: {
  question: string;
  onAnswer: (hasAccount: boolean) => void;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl bg-surface/70 border border-gold-500/25 px-3.5 py-3">
      <span className="text-xs font-bold text-mist-100 flex items-center gap-2">
        <HelpCircle className="w-4 h-4 text-gold-400 shrink-0" />
        <span>{question}</span>
      </span>
      <span className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => onAnswer(true)}
          className="min-h-[40px] px-4 py-2 rounded-lg text-xs font-bold bg-sage-500/15 border border-sage-500/40 text-sage-300 hover:bg-sage-500/25 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-sage-400/70 transition-colors"
        >
          Oui
        </button>
        <button
          type="button"
          onClick={() => onAnswer(false)}
          className="min-h-[40px] px-4 py-2 rounded-lg text-xs font-bold bg-gold-500/15 border border-gold-500/40 text-gold-300 hover:bg-gold-500/25 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-gold-400/70 transition-colors"
        >
          Non
        </button>
      </span>
    </div>
  );
}

/** Lien discret pour rouvrir un tutoriel même après avoir répondu « Oui ». */
function GuideToggle({
  open,
  onClick,
}: {
  open: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-gold-300 hover:text-gold-200 rounded-lg px-2 py-1 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-gold-400/70 shrink-0"
    >
      <BookOpen className="w-3.5 h-3.5" />
      <span>{open ? "Masquer le tutoriel" : "Voir le tutoriel"}</span>
    </button>
  );
}

/** Lien direct vers la page de la clé API, sans passer par le tutoriel. */
function DirectKeyLink({ guide }: { guide: ProviderGuide }) {
  return (
    <a
      href={guide.keyUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-sage-300 hover:text-sage-200 rounded-lg px-2 py-1 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-sage-400/70 shrink-0"
    >
      <span>{guide.keyLabel}</span>
      <ExternalLink className="w-3.5 h-3.5" />
    </a>
  );
}

/** Tutoriel pas à pas : création du compte puis récupération de la clé. */
function GuidePanel({
  guide,
  readyLabel,
  onReady,
}: {
  guide: ProviderGuide;
  readyLabel: string;
  onReady: () => void;
}) {
  return (
    <div className="rounded-2xl bg-ink-900/80 border border-gold-500/25 p-4 space-y-3.5">
      <span className="flex items-center gap-2 text-xs font-bold text-gold-300">
        <BookOpen className="w-4 h-4" />
        <span>Tutoriel pas à pas</span>
      </span>

      <ol className="space-y-3">
        {guide.steps.map((item, index) => (
          <li key={item.title} className="flex gap-3">
            <span className="w-5 h-5 shrink-0 rounded-full bg-gold-500/15 border border-gold-500/30 text-[11px] font-bold text-gold-300 flex items-center justify-center">
              {index + 1}
            </span>
            <div className="text-xs leading-relaxed">
              <strong className="text-mist-100">{item.title}</strong>
              <p className="text-mist-400 mt-0.5">{item.detail}</p>
              {item.bullets && (
                <ul className="mt-1.5 space-y-1">
                  {item.bullets.map((bullet) => (
                    <li key={bullet} className="text-mist-400 flex gap-1.5">
                      <span className="text-gold-400/80">•</span>
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </li>
        ))}
      </ol>

      <p className="text-[11px] text-mist-400 leading-relaxed border-t border-surface-border/60 pt-3">
        {guide.note}
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <a
          href={guide.signupUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[40px] items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-sage-300 bg-sage-500/10 border border-sage-500/30 hover:bg-sage-500/20 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-sage-400/70 transition-colors"
        >
          <span>{guide.signupLabel}</span>
          <UserPlus className="w-3.5 h-3.5" />
        </a>
        {guide.keyUrl !== guide.signupUrl && (
          <a
            href={guide.keyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[40px] items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-gold-300 bg-gold-500/10 border border-gold-500/30 hover:bg-gold-500/20 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-gold-400/70 transition-colors"
          >
            <span>{guide.keyLabel}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
        <button
          type="button"
          onClick={onReady}
          className="inline-flex min-h-[40px] items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-ink bg-gold-400 hover:bg-gold-300 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-gold-400/70 transition-colors"
        >
          <span>{readyLabel}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

interface AioMetadataFieldProps {
  value: string;
  onChange: (value: string) => void;
  password: string;
  onPasswordChange: (value: string) => void;
  onGenerate: () => Promise<string>;
}

/** Carte unique de configuration AIO Metadata : mot de passe, création, résultat. */
function AioMetadataField({
  value,
  onChange,
  password,
  onPasswordChange,
  onGenerate,
}: AioMetadataFieldProps) {
  const passwordInputId = useId();
  const manualInputId = useId();
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [manual, setManual] = useState(false);
  const [copied, setCopied] = useState(false);
  // En saisie manuelle, on garde l'input ouvert pendant la frappe au lieu de
  // basculer sur l'écran « Configuration prête » dès le premier caractère.
  const generated = !manual && value.trim().length > 0;
  const passwordTooShort = password.trim().length < 6;

  const handleGenerate = async () => {
    setStatus("loading");
    setErrorMessage("");
    try {
      const manifestUrl = await onGenerate();
      setManual(false);
      onChange(manifestUrl);
      setStatus("idle");
    } catch (error) {
      setStatus("error");
      setErrorMessage(error instanceof Error ? error.message : "La création a échoué.");
    }
  };

  return (
    <div className="p-4 rounded-2xl bg-surface-elevated/70 border border-surface-border/50 space-y-3">
      <div>
        <div className="text-sm font-bold text-mist-100 flex flex-wrap items-center gap-2">
          <Key className="w-4 h-4 text-gold-400" />
          <span>AIO Metadata</span>
          {generated && (
            <span className="inline-flex items-center gap-1 rounded-full border border-sage-500/35 bg-sage-500/15 px-2 py-0.5 text-[11px] font-semibold text-sage-300">
              <CheckCircle2 className="w-3 h-3" />
              <span>Prêt</span>
            </span>
          )}
        </div>
        <p className="text-xs text-mist-400 mt-1 leading-relaxed">
          Catalogues, affiches et métadonnées FR, créés avec vos clés TMDB / TVDB / MDBList.
          {!generated && (
            <>
              {" "}
              Choisissez un mot de passe de protection, puis cliquez sur « Créer ma
              configuration AIO Metadata » : elle est créée avec les clés saisies à
              l&apos;étape 2.
            </>
          )}
        </p>
      </div>

      {!manual && !generated && (
        <div className="space-y-2 p-4 rounded-2xl bg-gold-950/25 border border-gold-500/30">
          <label
            htmlFor={passwordInputId}
            className="text-xs font-bold text-mist-100 flex items-center gap-1.5"
          >
            <Lock className="w-3.5 h-3.5 text-gold-400" />
            <span>Mot de passe de protection AIO Metadata</span>
          </label>
          <PasswordInput
            id={passwordInputId}
            name="aio-protection-password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => onPasswordChange(e.target.value)}
            placeholder="6 caractères minimum"
            revealLabel="Afficher le mot de passe AIO Metadata"
            hideLabel="Masquer le mot de passe AIO Metadata"
          />
          <p className="text-xs text-mist-400 leading-relaxed">
            Il protège votre configuration AIO Metadata et servira à la modifier plus
            tard : notez-le. C&apos;est un mot de passe différent de celui de votre
            compte Nuvio.
          </p>
        </div>
      )}

      {generated ? (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-sage-300 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>Configuration prête : elle sera installée avec le profil Nuvio.</span>
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <code className="flex-1 min-w-0 break-all text-xs text-mist-300 bg-surface px-3 py-2 rounded-xl border border-surface-border">
              {value}
            </code>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard
                  .writeText(value)
                  .then(() => {
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  })
                  .catch(() => undefined);
              }}
              className="min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold text-gold-300 bg-gold-500/10 border border-gold-500/30 hover:bg-gold-500/20 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-gold-400/70 transition-colors"
            >
              {copied ? "Copié !" : "Copier"}
            </button>
            <button
              type="button"
              onClick={() => onChange("")}
              className="min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold text-mist-300 glass-panel border border-surface-border hover:bg-surface-hover focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-mist-400/70 transition-colors"
            >
              Recommencer
            </button>
          </div>
        </div>
      ) : manual ? (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor={manualInputId} className="text-xs font-bold text-mist-100">
              Lien de manifest AIO Metadata existant
            </label>
            <button
              type="button"
              onClick={() => {
                setManual(false);
                onChange("");
              }}
              className="min-h-[36px] text-xs font-semibold text-mist-400 hover:text-mist-200 underline decoration-dotted rounded-lg px-1.5"
            >
              Revenir à la création automatique
            </button>
          </div>
          <input
            id={manualInputId}
            type="text"
            name="aio-manifest-url"
            autoComplete="off"
            spellCheck={false}
            inputMode="url"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="https://aiometadata.elfhosted.com/stremio/xxxxxxxx/manifest.json"
            className="w-full px-4 py-2.5 rounded-xl bg-surface border border-surface-border text-mist-100 text-sm placeholder-mist-500 focus:border-gold-500 focus:outline-hidden"
          />
          <ManifestVerifyControl
            name="AIO Metadata"
            rawUrl={value}
            resolveUrl={buildProvidedManifestUrl}
            invalidMessage="Lien invalide : collez l'adresse complète du manifest AIO Metadata (commence par https:// et se termine par /manifest.json)."
          />
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleGenerate}
              disabled={status === "loading" || passwordTooShort}
              className="inline-flex min-h-[42px] items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-ink bg-gold-400 hover:bg-gold-300 disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-gold-400/70 transition-colors"
            >
              {status === "loading" ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>{status === "loading" ? "Création en cours…" : "Créer ma configuration AIO Metadata"}</span>
            </button>
            <button
              type="button"
              onClick={() => setManual(true)}
              className="min-h-[40px] text-xs font-semibold text-mist-400 hover:text-mist-200 underline decoration-dotted focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-mist-400/70 rounded-lg px-2"
            >
              J&apos;ai déjà une configuration, saisir mon lien
            </button>
          </div>

          {passwordTooShort && (
            <p className="text-xs text-gold-300 leading-relaxed">
              Choisissez d&apos;abord un mot de passe de protection (6 caractères minimum) ci-dessus.
            </p>
          )}
        </div>
      )}

      {status === "error" && errorMessage && (
        <p className="text-xs text-red-300 flex items-start gap-1.5 leading-relaxed">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{errorMessage}</span>
        </p>
      )}
    </div>
  );
}

function GuideField({
  label,
  description,
  value,
  placeholder,
  onChange,
  guide,
  secret = false,
  badge,
  children,
}: GuideFieldProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [answer, setAnswer] = useState<"unset" | "yes" | "no">("unset");
  const [guideOpen, setGuideOpen] = useState(false);
  const filled = value.trim().length > 0;
  // Si une valeur est déjà saisie ou reprise du profil existant, le champ
  // reste directement ouvert sans reposer la question « Oui / Non ».
  const effectiveAnswer = filled ? "yes" : answer;
  const showGuide = guideOpen || effectiveAnswer === "no";

  const openInputAndFocus = () => {
    setAnswer("yes");
    setGuideOpen(false);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  return (
    <div className="p-4 rounded-2xl bg-surface-elevated/70 border border-surface-border/50 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
        <div>
          <label
            htmlFor={effectiveAnswer === "yes" ? inputId : undefined}
            className="text-sm font-bold text-mist-100 flex flex-wrap items-center gap-2"
          >
            <Key className="w-4 h-4 text-gold-400 shrink-0" />
            <span>{label}</span>
            {badge && (
              <span className="rounded-full border border-gold-500/35 bg-gold-500/15 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em] text-gold-300">
                {badge}
              </span>
            )}
            {filled && (
              <span className="inline-flex items-center gap-1 rounded-full border border-sage-500/35 bg-sage-500/15 px-2 py-0.5 text-[11px] font-semibold text-sage-300">
                <CheckCircle2 className="w-3 h-3" />
                <span>{secret ? "Clé renseignée" : "Lien saisi"}</span>
              </span>
            )}
          </label>
          <p className="text-xs text-mist-400 mt-1 leading-relaxed">{description}</p>
        </div>
        {effectiveAnswer !== "unset" && (
          <div className="flex flex-wrap items-center sm:flex-col sm:items-end gap-1 shrink-0">
            <GuideToggle open={guideOpen} onClick={() => setGuideOpen((current) => !current)} />
            {!showGuide && <DirectKeyLink guide={guide} />}
          </div>
        )}
      </div>

      {effectiveAnswer === "unset" && (
        <AccountQuestion
          question={guide.question}
          onAnswer={(hasAccount) => {
            if (hasAccount) {
              openInputAndFocus();
            } else {
              setAnswer("no");
              setGuideOpen(true);
            }
          }}
        />
      )}

      {showGuide && (
        <GuidePanel
          guide={guide}
          readyLabel={secret ? "J'ai ma clé, je la colle" : "J'ai mon lien, je le colle"}
          onReady={openInputAndFocus}
        />
      )}

      {effectiveAnswer === "yes" && (
        <>
          {/* Le navigateur remplirait sinon ces champs avec l'identifiant du
              site : les clés et les liens ne sont pas des identifiants. */}
          {secret ? (
            <PasswordInput
              inputRef={inputRef}
              id={inputId}
              autoComplete="new-password"
              spellCheck={false}
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder={placeholder}
              revealLabel={`Afficher ${label}`}
              hideLabel={`Masquer ${label}`}
            />
          ) : (
            <input
              ref={inputRef}
              id={inputId}
              type="text"
              autoComplete="off"
              spellCheck={false}
              inputMode="url"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder={placeholder}
              className="w-full px-4 py-2.5 rounded-xl bg-surface border border-surface-border text-mist-100 text-sm placeholder-mist-500 focus:border-gold-500 focus:outline-hidden"
            />
          )}
          {children}
        </>
      )}
    </div>
  );
}

interface AddonToggleProps {
  name: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Clé manquante à l'étape 2 : l'addon ne peut pas être généré. */
  blockedReason?: string;
  /** Retour direct à l'étape 2 pour renseigner la clé manquante. */
  onGoToKeys?: () => void;
}

/** Addon du pack français configuré automatiquement par l'assistant. */
function AddonToggle({
  name,
  description,
  checked,
  onChange,
  blockedReason,
  onGoToKeys,
}: AddonToggleProps) {
  const disabled = Boolean(blockedReason);

  return (
    <div
      className={`rounded-xl border px-3.5 py-3 transition-colors space-y-2 ${
        disabled
          ? "border-surface-border/40 bg-surface/40"
          : "border-surface-border/60 bg-surface/60 hover:border-gold-500/40"
      }`}
    >
      <label className={`flex items-start gap-3 ${disabled ? "" : "cursor-pointer"}`}>
        <input
          type="checkbox"
          checked={!disabled && checked}
          disabled={disabled}
          onChange={(event) => onChange(event.target.checked)}
          className="mt-0.5 h-4 w-4 shrink-0 accent-gold-400 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-gold-400/70"
        />
        <span className="space-y-1">
          <span className="flex flex-wrap items-center gap-2">
            <span
              className={`text-sm font-bold ${disabled ? "text-mist-400" : "text-mist-100"}`}
            >
              {name}
            </span>
            <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-sage-300 bg-sage-500/10 border border-sage-500/30 rounded-full px-2 py-0.5">
              Configuration automatique
            </span>
          </span>
          <span className="block text-xs leading-relaxed text-mist-400">
            {description}
          </span>
        </span>
      </label>
      {blockedReason && (
        <div className="pl-7 flex flex-wrap items-center gap-2 text-xs leading-relaxed text-gold-300">
          <span>{blockedReason}</span>
          {onGoToKeys && (
            <button
              type="button"
              onClick={onGoToKeys}
              className="underline decoration-gold-400/60 underline-offset-4 font-semibold hover:text-gold-200 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-gold-400/70 rounded-sm"
            >
              Revenir à l&apos;étape 2
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function NuvioConfiguratorModal({
  isOpen,
  onClose,
  onSwitchToUpdate,
}: NuvioConfiguratorModalProps) {
  if (!isOpen) return null;
  return <NuvioConfiguratorDialog onClose={onClose} onSwitchToUpdate={onSwitchToUpdate} />;
}

function NuvioConfiguratorDialog({
  onClose,
  onSwitchToUpdate,
}: {
  onClose: () => void;
  onSwitchToUpdate?: () => void;
}) {
  const [viewState, setViewState] = useState<ViewState>("form");
  const [step, setStep] = useState<WizardStep>(1);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [tmdbKey, setTmdbKey] = useState("");
  const [tvdbKey, setTvdbKey] = useState("");
  const [mdblistKey, setMdblistKey] = useState("");
  const [torboxKey, setTorboxKey] = useState("");
  const [alldebridKey, setAlldebridKey] = useState("");
  const [realdebridKey, setRealdebridKey] = useState("");
  const [premiumizeKey, setPremiumizeKey] = useState("");
  const [protectionPassword, setProtectionPassword] = useState("");
  const [aioMetadataUrl, setAioMetadataUrl] = useState("");
  const [lumioManifestUrl, setLumioManifestUrl] = useState("");
  const [streamFusionManifestUrl, setStreamFusionManifestUrl] = useState("");
  const [bingecatManifestUrl, setBingecatManifestUrl] = useState("");
  /** Addons français configurés automatiquement. */
  const [includeLoostream, setIncludeLoostream] = useState(true);
  const [includeUwuFr, setIncludeUwuFr] = useState(false);

  const [errorMessage, setErrorMessage] = useState("");
  const [progressState, setProgressState] = useState<{
    step: string;
    percent: number;
    details: string;
  }>({
    step: "Initialisation",
    percent: 0,
    details: "Préparation des collections…",
  });

  const [createdNewAccount, setCreatedNewAccount] = useState(false);
  /** Vérification du compte Nuvio en cours (bouton « Suivant » de l'étape 1). */
  const [verifyingAccount, setVerifyingAccount] = useState(false);
  /** Garde synchrone contre les doubles clics sur « Suivant ». */
  const verifyingAccountRef = useRef(false);
  /**
   * Session Nuvio validée à l'étape 1 : le mot de passe saisi a été accepté par
   * l'API. Conservée avec l'email et le mot de passe testés, afin d'être
   * réutilisée à l'envoi tant que l'utilisateur ne modifie pas ses identifiants.
   */
  const [verifiedAuth, setVerifiedAuth] = useState<{
    token: string;
    userId: string;
    isNewAccount: boolean;
    email: string;
    password: string;
  } | null>(null);
  /** Nom du profil Nuvio ciblé (existant ou à créer). */
  const [profileName, setProfileName] = useState("FOCALE");
  const [targetProfileName, setTargetProfileName] = useState("FOCALE");
  const [profileMode, setProfileMode] = useState<"existing" | "new">("new");
  /** Débrideur affiché à l'étape 2 (ou les 4 en même temps en mode multi). */
  const [activeDebridTab, setActiveDebridTab] = useState<DebridTabId>("torbox");
  const [showAllDebrids, setShowAllDebrids] = useState(false);
  /** Résumé des éléments repris automatiquement depuis un profil déjà configuré. */
  const [reusedProfileSummary, setReusedProfileSummary] = useState<{
    profileName: string;
    items: string[];
  } | null>(null);
  const prefilledProfileKeyRef = useRef<string>("");
  /** Valeurs posées par le pré-remplissage automatique (effaçables si on change de profil). */
  const autoFilledRef = useRef<Partial<Record<string, string | boolean>>>({});
  const profileNameRef = useRef(profileName);
  useEffect(() => {
    profileNameRef.current = profileName;
  }, [profileName]);
  const [settingsNotice, setSettingsNotice] = useState("");
  /**
   * Addons d'avant l'installation, avec la session qui permet de les remettre
   * en place. Renseigné dès qu'une écriture a eu lieu, effacé à la remise en
   * état ou à la fermeture de l'assistant.
   */
  const [undoState, setUndoState] = useState<{
    token: string;
    profileIndex: number;
    snapshot: AddonsSnapshot;
  } | null>(null);
  /** Informations manquantes à l'étape 2, pour la demande de confirmation. */
  const [missingKeysWarning, setMissingKeysWarning] = useState<{
    debrid: boolean;
    tmdb: boolean;
  } | null>(null);
  /** Alerte à l'étape 3 si un mot de passe AIO Metadata est saisi sans avoir créé la config. */
  const [aioPendingWarning, setAioPendingWarning] = useState(false);
  const sendingRef = useRef(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const successTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const emailFieldId = useId();
  const passwordFieldId = useId();
  const profileFieldId = useId();
  const bingecatFieldId = useId();
  const totalSteps = 4;

  /**
   * Clés de débrideur saisies à l'étape 2, sous la forme attendue par les
   * générateurs de manifest et par l'API Nuvio.
   */
  const debridKeySet = {
    torboxApiKey: torboxKey,
    alldebridApiKey: alldebridKey,
    realdebridApiKey: realdebridKey,
    premiumizeApiKey: premiumizeKey,
  };

  useModalDialog({
    dialogRef,
    initialFocusRef: emailInputRef,
    fallbackFocusRef: closeButtonRef,
    onClose,
    canClose: viewState !== "installing",
  });

  useEffect(() => {
    return () => {
      if (successTimeoutRef.current !== null) {
        clearTimeout(successTimeoutRef.current);
      }
    };
  }, []);

  // Remonte le défilement interne en haut à chaque changement d'étape ou d'écran.
  useEffect(() => {
    scrollContainerRef.current?.scrollTo({ top: 0 });
  }, [step, viewState]);

  /** Crée la configuration AIO Metadata côté serveur, avec les clés de l'étape 2. */
  const createAioMetadataConfig = async (): Promise<string> => {
    const res = await fetch("/api/aiometadata", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tmdbApiKey: tmdbKey,
        tvdbApiKey: tvdbKey,
        mdblistApiKey: mdblistKey,
        password: protectionPassword,
      }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.manifestUrl) {
      throw new Error(data?.error || "La création de la configuration AIO Metadata a échoué.");
    }
    setAioPendingWarning(false);
    return data.manifestUrl as string;
  };

  const {
    currentSession: loadedAccountSession,
    loadingProfiles,
    setLoadedSession,
  } = useNuvioProfilesLoader({
    active: step === 1,
    email,
    password,
    onLoaded: (session) => {
      setVerifiedAuth({
        token: session.token,
        userId: session.userId,
        isNewAccount: false,
        email: session.email,
        password: session.password,
      });
      setErrorMessage("");
      if (session.profiles.length > 0) {
        const wanted = (profileNameRef.current.trim() || "FOCALE").toLowerCase();
        const matching = session.profiles.find((p) => p.name.trim().toLowerCase() === wanted);
        if (matching) {
          setProfileMode("existing");
          setProfileName(matching.name);
        } else if (session.profiles.length >= MAX_PROFILES) {
          setProfileMode("existing");
          setProfileName(session.profiles[0].name);
        } else {
          setProfileMode("new");
        }
      } else {
        setProfileMode("new");
      }
    },
  });

  /** Profils déjà chargés pour les identifiants actuellement saisis. */
  const currentProfiles = loadedAccountSession?.profiles ?? null;

  /**
   * Efface uniquement les valeurs qui avaient été pré-remplies automatiquement
   * depuis un autre profil sans avoir été modifiées par l'utilisateur.
   */
  const clearPreviousAutoFill = () => {
    const prev = autoFilledRef.current;
    if (prev.torboxKey && torboxKey === prev.torboxKey) setTorboxKey("");
    if (prev.alldebridKey && alldebridKey === prev.alldebridKey) setAlldebridKey("");
    if (prev.realdebridKey && realdebridKey === prev.realdebridKey) setRealdebridKey("");
    if (prev.premiumizeKey && premiumizeKey === prev.premiumizeKey) setPremiumizeKey("");
    if (prev.tmdbKey && tmdbKey === prev.tmdbKey) setTmdbKey("");
    if (prev.mdblistKey && mdblistKey === prev.mdblistKey) setMdblistKey("");
    if (prev.aioMetadataUrl && aioMetadataUrl === prev.aioMetadataUrl) setAioMetadataUrl("");
    if (prev.lumioManifestUrl && lumioManifestUrl === prev.lumioManifestUrl) setLumioManifestUrl("");
    if (prev.streamFusionManifestUrl && streamFusionManifestUrl === prev.streamFusionManifestUrl) {
      setStreamFusionManifestUrl("");
    }
    if (prev.bingecatManifestUrl && bingecatManifestUrl === prev.bingecatManifestUrl) {
      setBingecatManifestUrl("");
    }
    if (prev.includeUwuFr === true && includeUwuFr === true) setIncludeUwuFr(false);
    autoFilledRef.current = {};
    prefilledProfileKeyRef.current = "";
    setReusedProfileSummary(null);
  };

  /**
   * Lorsqu'un profil existant est sélectionné à l'étape 1, reprend en lecture
   * seule ses clés (TMDB, MDBList, TorBox, AllDebrid, Real-Debrid, Premiumize)
   * et ses liens d'addons (AIO Metadata, Lumio, StreamFusion, Bingecat).
   */
  const prefillFromExistingProfile = async (
    token: string,
    accountEmail: string,
    targetProfile: { profile_index: number; name: string },
  ) => {
    const cacheKey = `${accountEmail.toLowerCase()}::${targetProfile.profile_index}`;
    if (prefilledProfileKeyRef.current === cacheKey) return;
    if (prefilledProfileKeyRef.current && prefilledProfileKeyRef.current !== cacheKey) {
      clearPreviousAutoFill();
    }
    prefilledProfileKeyRef.current = cacheKey;

    const [credentials, addons] = await Promise.all([
      NuvioApi.getProviderCredentials(token, targetProfile.profile_index).catch(() => ({})),
      NuvioApi.getAddons(token, targetProfile.profile_index).catch(() => []),
    ]);

    const storedKeys = effectiveProfileKeys(credentials, addons);
    const extracted = extractProfileAddons(addons);
    const items: string[] = [];
    const auto: Partial<Record<string, string | boolean>> = {};
    let preferredTab: DebridTabId | null = null;

    const canFill = (current: string, prevKey: string) =>
      !current.trim() || current === autoFilledRef.current[prevKey];

    if (canFill(torboxKey, "torboxKey") && storedKeys.torboxKey) {
      setTorboxKey(storedKeys.torboxKey);
      auto.torboxKey = storedKeys.torboxKey;
      preferredTab = preferredTab ?? "torbox";
      items.push("TorBox");
    }
    if (canFill(alldebridKey, "alldebridKey") && storedKeys.alldebridKey) {
      setAlldebridKey(storedKeys.alldebridKey);
      auto.alldebridKey = storedKeys.alldebridKey;
      preferredTab = preferredTab ?? "alldebrid";
      items.push("AllDebrid");
    }
    if (canFill(realdebridKey, "realdebridKey") && storedKeys.realdebridKey) {
      setRealdebridKey(storedKeys.realdebridKey);
      auto.realdebridKey = storedKeys.realdebridKey;
      preferredTab = preferredTab ?? "realdebrid";
      items.push("Real-Debrid");
    }
    if (canFill(premiumizeKey, "premiumizeKey") && storedKeys.premiumizeKey) {
      setPremiumizeKey(storedKeys.premiumizeKey);
      auto.premiumizeKey = storedKeys.premiumizeKey;
      preferredTab = preferredTab ?? "premiumize";
      items.push("Premiumize");
    }
    if (preferredTab) {
      setActiveDebridTab(preferredTab);
    }
    if (canFill(tmdbKey, "tmdbKey") && storedKeys.tmdbKey) {
      setTmdbKey(storedKeys.tmdbKey);
      auto.tmdbKey = storedKeys.tmdbKey;
      items.push("TMDB");
    }
    if (canFill(mdblistKey, "mdblistKey") && storedKeys.mdblistKey) {
      setMdblistKey(storedKeys.mdblistKey);
      auto.mdblistKey = storedKeys.mdblistKey;
      items.push("MDBList");
    }
    if (canFill(aioMetadataUrl, "aioMetadataUrl") && extracted.aioMetadataUrl) {
      setAioMetadataUrl(extracted.aioMetadataUrl);
      auto.aioMetadataUrl = extracted.aioMetadataUrl;
      items.push("AIO Metadata");
    }
    if (canFill(lumioManifestUrl, "lumioManifestUrl") && extracted.lumioManifestUrl) {
      setLumioManifestUrl(extracted.lumioManifestUrl);
      auto.lumioManifestUrl = extracted.lumioManifestUrl;
      items.push("Lumio");
    }
    if (
      canFill(streamFusionManifestUrl, "streamFusionManifestUrl") &&
      extracted.streamFusionManifestUrl
    ) {
      setStreamFusionManifestUrl(extracted.streamFusionManifestUrl);
      auto.streamFusionManifestUrl = extracted.streamFusionManifestUrl;
      items.push("StreamFusion");
    }
    if (canFill(bingecatManifestUrl, "bingecatManifestUrl") && extracted.bingecatManifestUrl) {
      setBingecatManifestUrl(extracted.bingecatManifestUrl);
      auto.bingecatManifestUrl = extracted.bingecatManifestUrl;
      items.push("Bingecat");
    }
    if (extracted.hasUwuFr && !includeUwuFr) {
      setIncludeUwuFr(true);
      auto.includeUwuFr = true;
    }

    autoFilledRef.current = auto;
    setReusedProfileSummary(items.length > 0 ? { profileName: targetProfile.name, items } : null);
  };

  /**
   * Vérifie le compte Nuvio auprès de l'API officielle : connexion si le compte
   * existe, création avec le mot de passe saisi sinon (messages d'erreur en
   * français affichés dans le bandeau de l'assistant).
   */
  const verifyNuvioAccount = async (): Promise<{
    token: string;
    profiles: Awaited<ReturnType<typeof NuvioApi.getProfiles>> | null;
  } | null> => {
    if (verifyingAccountRef.current) return null;
    verifyingAccountRef.current = true;
    const cleanEmail = email.trim();
    setVerifyingAccount(true);
    try {
      const auth = await NuvioApi.autoAuth(cleanEmail, password);
      const profiles = await NuvioApi.getProfiles(auth.token).catch(() => null);
      if (profiles) {
        setLoadedSession({
          email: cleanEmail,
          password,
          token: auth.token,
          userId: auth.userId,
          profiles,
        });
      }
      const issue = profiles ? profileTargetIssue(profiles, profileName) : null;
      if (issue) {
        setVerifiedAuth(null);
        setErrorMessage(issue);
        return null;
      }
      setVerifiedAuth({ ...auth, email: cleanEmail, password });
      return { token: auth.token, profiles };
    } catch (err) {
      setVerifiedAuth(null);
      setErrorMessage(authErrorMessage(err));
      return null;
    } finally {
      verifyingAccountRef.current = false;
      setVerifyingAccount(false);
    }
  };

  /** Session Nuvio déjà validée pour les identifiants actuellement saisis. */
  const currentVerifiedAuth =
    verifiedAuth && verifiedAuth.email === email.trim() && verifiedAuth.password === password
      ? verifiedAuth
      : null;

  const goToNextStep = async () => {
    setErrorMessage("");

    if (step === 1) {
      const credentialsIssue = validateNuvioCredentials(email, password);
      if (credentialsIssue) {
        setErrorMessage(credentialsIssue);
        return;
      }
      let activeToken = currentVerifiedAuth?.token ?? "";
      let activeProfiles = currentProfiles;

      if (currentVerifiedAuth && currentProfiles) {
        const issue = profileTargetIssue(currentProfiles, profileName);
        if (issue) {
          setErrorMessage(issue);
          return;
        }
      } else if (!currentVerifiedAuth) {
        // Aucun passage à l'étape 2 sans mot de passe confirmé par Nuvio.
        const verified = await verifyNuvioAccount();
        if (!verified) return;
        activeToken = verified.token;
        activeProfiles = verified.profiles;
      }

      const desiredName = (profileName.trim() || "FOCALE").toLowerCase();
      const matchingProfile = activeProfiles?.find(
        (profile) => profile.name.trim().toLowerCase() === desiredName,
      );
      if (activeToken && matchingProfile) {
        setVerifyingAccount(true);
        try {
          await prefillFromExistingProfile(activeToken, email.trim(), matchingProfile);
        } finally {
          setVerifyingAccount(false);
        }
      } else if (prefilledProfileKeyRef.current) {
        clearPreviousAutoFill();
      }
    }

    if (step === 2) {
      // Un seul débrideur suffit.
      const missing = {
        debrid: !debridNames(debridKeySet),
        tmdb: !tmdbKey.trim(),
      };
      if (missing.debrid || missing.tmdb) {
        setMissingKeysWarning(missing);
        return;
      }
    }

    if (step === 3 && protectionPassword.trim().length >= 6 && !aioMetadataUrl.trim()) {
      setAioPendingWarning(true);
      return;
    }

    setMissingKeysWarning(null);
    setAioPendingWarning(false);

    if (step < totalSteps) {
      setStep((currentStep) => (currentStep + 1) as WizardStep);
    }
  };

  const goToPreviousStep = () => {
    setErrorMessage("");
    setMissingKeysWarning(null);
    setAioPendingWarning(false);
    if (step > 1) {
      setStep((currentStep) => (currentStep - 1) as WizardStep);
    }
  };

  const handleSendToNuvio = async () => {
    if (sendingRef.current) return;

    const credentialsIssue = validateNuvioCredentials(email, password);
    if (credentialsIssue) {
      setErrorMessage(credentialsIssue);
      setStep(1);
      return;
    }

    sendingRef.current = true;
    setErrorMessage("");
    setViewState("installing");

    try {
      setProgressState({
        step: "Connexion ou création du compte Nuvio",
        percent: 20,
        details: "Vérification sécurisée auprès de l'API officielle de Nuvio…",
      });

      // Le compte a déjà été vérifié à l'étape 1 : sa session est réutilisée
      // tant que l'email et le mot de passe n'ont pas changé.
      const authRes = currentVerifiedAuth ?? (await NuvioApi.autoAuth(email, password));
      setCreatedNewAccount(authRes.isNewAccount);

      setProgressState({
        step: authRes.isNewAccount ? "Compte Nuvio créé" : "Connexion Nuvio réussie",
        percent: 40,
        details: "Préparation du profil Nuvio de destination…",
      });

      const desiredName = profileName.trim() || "FOCALE";
      const accountProfiles = await NuvioApi.getProfiles(authRes.token);
      let targetProfile = accountProfiles.find(
        (p) => p.name.trim().toLowerCase() === desiredName.toLowerCase(),
      );

      if (!targetProfile) {
        targetProfile = await NuvioApi.createProfile(authRes.token, desiredName);
      }

      setTargetProfileName(targetProfile.name);

      setProgressState({
        step: "Ajout des collections françaises",
        percent: 65,
        details: `Envoi des ${collectionCounts.collections} collections et ${collectionCounts.folders} dossiers francophones…`,
      });

      const collRes = await fetch("/nuvio-collections-fr.json");
      if (!collRes.ok) {
        throw new Error(
          "La liste des collections n'a pas pu être téléchargée depuis ce site. Rechargez la page, puis réessayez.",
        );
      }
      const fullCollections = await collRes.json();
      // Les visuels « En vedette » de Kaptain sont remplacés sur place tous les
      // quatorze jours : une version par cycle évite que Nuvio resserve l'ancienne
      // affiche depuis son cache d'images.
      //
      // Les rangées personnelles de « Pour vous » viennent de Bingecat quand son
      // manifest est fourni : elles portent l'identifiant d'addon propre à ce
      // compte, donc elles ne peuvent pas vivre dans le fichier du site.
      let collectionsToPush = versionSpotlightArt(fullCollections, spotlightArtVersion());
      const bingecatUrl = normaliseBingecatManifestUrl(bingecatManifestUrl);
      if (bingecatUrl) {
        try {
          const manifestRes = await fetch(bingecatUrl, {
            signal: AbortSignal.timeout(6_000),
          });
          if (manifestRes.ok) {
            const manifest = (await manifestRes.json()) as BingecatManifest;
            collectionsToPush = attachBingecatRows(collectionsToPush, bingecatRows(manifest));
          }
        } catch {
          // Manifest injoignable : le profil part sans les rangées Bingecat,
          // l'installation de l'addon reste possible.
        }
      }

      await NuvioApi.pushCollections(
        authRes.token,
        targetProfile.profile_index,
        collectionsToPush,
      );

      setProgressState({
        step: "Préparation des addons",
        percent: 76,
        details: "Vos addons personnalisés, Torrentio et Comet avec votre débrideur…",
      });

      const addons = NuvioApi.buildAddonsList(
        {
          tmdbApiKey: tmdbKey,
          tvdbApiKey: tvdbKey,
          mdblistApiKey: mdblistKey,
          ...debridKeySet,
        },
        {
          aioMetadataUrl: validAioUrl || undefined,
          lumioManifestUrl,
          streamFusionManifestUrl,
          bingecatManifestUrl,
          profileName: profileName.trim() || "FOCALE",
          loostream: includeLoostream,
          uwuFr: includeUwuFr,
        },
      );
      // Un manifest muet n'est pas installé : dans le profil il ne produirait
      // ni source ni rangée, et l'accueil Nuvio garderait une entrée morte,
      // impossible à distinguer d'une panne passagère.
      setProgressState({
        step: "Vérification des addons",
        percent: 80,
        details: "Chaque manifest est appelé une fois : ceux qui répondent mal sont écartés.",
      });
      const preflight = await preflightManifests(addons);
      setProgressState({
        step: "Installation des addons",
        percent: 86,
        details: `${preflight.ready.length} addon${preflight.ready.length > 1 ? "s" : ""} à installer dans le profil « ${targetProfile.name} »…`,
      });
      // Liste d'avant l'écriture : relevée ici, avant tout envoi, pour que la
      // remise en état reste possible même si l'installation échoue à
      // mi-chemin. Gardée telle quelle si une première tentative a déjà écrit
      // dans ce profil : la bonne référence reste la liste d'origine.
      const previous = await NuvioApi.getAddonsSnapshot(
        authRes.token,
        targetProfile.profile_index,
      ).catch(() => []);
      if (previous.length > 0) {
        setUndoState((current) =>
          current && current.profileIndex === targetProfile.profile_index
            ? current
            : {
                token: authRes.token,
                profileIndex: targetProfile.profile_index,
                snapshot: {
                  profileName: targetProfile.name || profileName.trim() || "FOCALE",
                  takenAt: new Date().toISOString(),
                  addons: previous,
                },
              },
        );
      }

      const managedHosts = new Set<string>([
        "aiometadata.elfhosted.com",
        ...FOCALE_ADDONS.flatMap((addon) => [
          ...(addon.host ? [addon.host] : []),
          ...(addon.knownHosts ?? []),
        ]),
      ]);
      const replacedHosts = preflight.ready
        .map((addon) => addonHost(addon.url))
        .filter((host) => managedHosts.has(host));
      await NuvioApi.installAddons(authRes.token, targetProfile.profile_index, preflight.ready, {
        removeHosts: [...RETIRED_ADDONS.map((addon) => addon.host), ...replacedHosts],
      });

      const noticeParts: string[] = [];

      if (preflight.failed.length > 0) {
        noticeParts.push(
          `${formatFrenchList(
            preflight.failed.map((addon) => `${addon.name} (${addon.reason})`),
          )} n'a pas été installé : son manifest est indisponible (raison entre parenthèses). Relancez la mise à jour depuis la fenêtre « Mettre à jour mes collections » quand il sera de nouveau en ligne.`,
        );
      }

      // Nuvio Desktop n'utilise pas de clé TMDB intégrée : sans `tmdb_api_key`
      // propre au profil, ses catalogues TMDB (la majorité des collections)
      // restent vides, alors que les apps TV et mobile les affichent.
      try {
        const seededKeys = await NuvioApi.seedProviderCredentials(authRes.token, targetProfile.profile_index, {
          tmdbApiKey: tmdbKey,
          mdblistApiKey: mdblistKey,
          torboxApiKey: torboxKey,
          realdebridApiKey: realdebridKey,
          premiumizeApiKey: premiumizeKey,
        });
        if (seededKeys.pushed === 0) {
          noticeParts.push(
            "Aucune clé de métadonnées ni clé de débrideur n'a été déposée dans ce profil : sans clé TMDB, Nuvio Desktop n'affichera pas les catalogues TMDB (l'application mobile et la TV utilisent une clé TMDB intégrée).",
          );
        } else if (seededKeys.verificationError) {
          noticeParts.push(
            `Clés envoyées dans le profil (${seededKeys.providers.join(", ")}), mais sans confirmation : la relecture a échoué (${seededKeys.verificationError}).`,
          );
        } else if (seededKeys.unverified.length > 0) {
          noticeParts.push(
            `Clés envoyées dans le profil (${seededKeys.providers.join(", ")}) mais non retrouvées après relecture : ${seededKeys.unverified.join(", ")}. Vérifiez « API keys and provider credentials » dans l'Account Manager.`,
          );
        }
      } catch (seedErr) {
        noticeParts.push(
          `Les clés de l'étape 2 n'ont pas pu être déposées dans le profil (${
            seedErr instanceof Error ? seedErr.message : "erreur inconnue"
          }). Nuvio Desktop en a besoin : saisissez-les dans Réglages → TMDB de l'application.`,
        );
      }

      setSettingsNotice(noticeParts.join(" "));

      setProgressState({
        step: "Réglages du profil",
        percent: 92,
        details:
          "Français par défaut : métadonnées, sous-titres forcés et piste audio, notes MDBList activées (téléviseur, mobile, ordinateur)…",
      });

      // Les clients Nuvio démarrent en anglais, sans préférence de langue et sans
      // notes externes : on règle le profil pour les trois plateformes avant de
      // rendre la main.
      try {
        const profileDefaults = await NuvioApi.applyProfileDefaults(
          authRes.token,
          targetProfile.profile_index,
        );
        if (profileDefaults.errors.length > 0) {
          noticeParts.push(
            `Les réglages du profil n'ont pas pu être posés sur ${formatFrenchList(
              profileDefaults.errors,
            )}. Réglez-les dans l'application : Réglages → Intégrations → TMDB Enrichment → Language, Réglages → Lecture → Sous-titres, et Réglages → Intégrations → MDBList.`,
          );
        }
        if (profileDefaults.unverified.length > 0) {
          noticeParts.push(
            `Réglages envoyés mais non confirmés sur ${formatFrenchList(
              profileDefaults.unverified,
            )}. Vérifiez-les dans l'application : Réglages → Lecture (langue des sous-titres et mode forcé), TMDB Enrichment → Language, et MDBList Ratings.`,
          );
        }
        setSettingsNotice(noticeParts.join(" "));
      } catch (languageErr) {
        noticeParts.push(
          `Les réglages du profil n'ont pas pu être posés (${
            languageErr instanceof Error ? languageErr.message : "erreur inconnue"
          }). Réglez-les dans l'application : Réglages → Lecture pour les sous-titres, Intégrations → TMDB Enrichment → Language pour les métadonnées, Intégrations → MDBList pour les notes.`,
        );
        setSettingsNotice(noticeParts.join(" "));
      }

      setProgressState({
        step: "Configuration terminée",
        percent: 100,
        details: "Votre profil Nuvio est configuré et prêt à l'emploi.",
      });

      successTimeoutRef.current = setTimeout(() => {
        setViewState("success");
      }, 900);
    } catch (err: unknown) {
      console.error(err);
      setErrorMessage(err instanceof Error ? err.message : "Une erreur est survenue lors de la configuration.");
      setViewState("form");
    } finally {
      sendingRef.current = false;
    }
  };

  const stepTitles: Record<WizardStep, string> = {
    1: "Compte Nuvio",
    2: "Clés API",
    3: "Addons",
    4: "Récapitulatif",
  };

  /**
   * Débrideurs retenus à l'étape 2 : « TorBox », « TorBox et AllDebrid », « ».
   * Torrentio et Comet les lisent tous ; UwU-FR n'accepte que TorBox et
   * AllDebrid.
   */
  const selectedDebridNames = debridNames(debridKeySet);
  const hasTmdbKey = Boolean(tmdbKey.trim());
  const canUseUwuFr = debridUsableBy(debridKeySet, "uwu-fr");
  const validAioUrl = buildProvidedManifestUrl(aioMetadataUrl);
  const validLumioUrl = buildLumioUrl(lumioManifestUrl);
  const validStreamFusionUrl = buildStreamFusionUrl(streamFusionManifestUrl);
  const validBingecatUrl = normaliseBingecatManifestUrl(bingecatManifestUrl);

  /** Addons français configurés automatiquement. */
  const autoFrenchAddons = [
    ...(includeLoostream && hasTmdbKey ? ["Loostream"] : []),
    ...(includeUwuFr && canUseUwuFr && hasTmdbKey ? ["UwU-FR"] : []),
  ];
  /** Tous les addons français retenus (auto + StreamFusion). */
  const frenchAddons = [
    ...autoFrenchAddons,
    ...(validStreamFusionUrl ? ["StreamFusion"] : []),
  ];

  /** Contenu réellement installé, pour un récapitulatif de fin exact. */
  const installedContents = [
    "la collection complète",
    "les addons de base",
    ...(validAioUrl ? ["votre configuration AIO Metadata"] : []),
    ...(validLumioUrl ? ["votre profil Lumio"] : []),
    ...(validBingecatUrl ? ["vos recommandations Bingecat"] : []),
    ...(frenchAddons.length > 0
      ? [`les addons français (${formatFrenchList(frenchAddons)})`]
      : []),
  ];

  const handleStep1Enter = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      void goToNextStep();
    }
  };

  return (
    <div
      onClick={(event) => {
        if (event.target === event.currentTarget && viewState !== "installing") {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="configurateur-nuvio-titre"
        className="max-h-[92dvh] w-full max-w-2xl overflow-hidden rounded-card border border-line bg-ink-800 shadow-panel flex flex-col"
      >
        <div className="p-5 sm:p-6 border-b border-surface-border flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Aperture className="h-6 w-6 text-gold-400" strokeWidth={1.6} />
            <div>
              <h3
                id="configurateur-nuvio-titre"
                className="display text-xl text-mist-100 sm:text-2xl"
              >
                Configurer mon Nuvio
              </h3>
              <p className="text-xs text-mist-400">
                Assistant guidé · quatre étapes · tout en français
              </p>
            </div>
          </div>
          {viewState !== "installing" && (
            <button
              ref={closeButtonRef}
              onClick={onClose}
              className="flex h-11 w-11 items-center justify-center rounded-xl text-mist-400 hover:text-mist-100 hover:bg-surface-hover focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-gold-400/70 transition-colors"
              aria-label="Fermer le configurateur"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <div ref={scrollContainerRef} className="p-5 sm:p-7 overflow-y-auto flex-1 space-y-6">
          {viewState === "form" && (
            <div className="space-y-6 animate-in fade-in">
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs text-mist-400">
                  <span>
                    Étape {step} sur {totalSteps}
                  </span>
                  <span className="font-semibold text-gold-300">
                    {stepTitles[step]}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-surface-elevated border border-surface-border overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gold-400 transition-all duration-300"
                    style={{ width: `${(step / totalSteps) * 100}%` }}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {([1, 2, 3, 4] as WizardStep[]).map((item) => (
                    <button
                      key={item}
                      type="button"
                      disabled={item > step}
                      aria-current={item === step ? "step" : undefined}
                      onClick={() => (item < step ? setStep(item) : undefined)}
                      className={`rounded-xl px-2.5 py-2 text-xs font-bold border transition-colors ${
                        item === step
                          ? "bg-gold-500/20 border-gold-400 text-mist-100"
                          : item < step
                            ? "bg-sage-500/10 border-sage-500/30 text-sage-300 hover:bg-sage-500/15"
                            : "bg-surface/60 border-surface-border text-mist-500 cursor-not-allowed opacity-70"
                      }`}
                    >
                      {item}. {stepTitles[item]}
                    </button>
                  ))}
                </div>
              </div>

              {errorMessage && (
                <div className="p-3.5 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {step === 1 && (
                <section className="space-y-5">
                  <div>
                    <h4 className="display text-2xl text-mist-100">
                      1. Connectez ou créez votre compte Nuvio
                    </h4>
                    <p className="text-sm text-mist-400 mt-2 leading-relaxed">
                      Entrez l&apos;email et le mot de passe que vous utilisez (ou voulez
                      utiliser) sur Nuvio. La vérification se fait dès « Suivant » :
                      si le compte existe, le mot de passe est contrôlé ; s&apos;il
                      n&apos;existe pas encore, il est créé avec ce mot de passe.
                    </p>
                  </div>

                  <div className="bg-gold-950/25 border border-gold-500/30 rounded-2xl p-4 flex items-start gap-3">
                    <Lock className="w-4 h-4 text-sage-400 shrink-0 mt-0.5" />
                    <div className="text-xs text-mist-300 leading-relaxed">
                      <strong className="text-mist-100 block mb-0.5">
                        Vos identifiants restent côté Nuvio
                      </strong>
                      Ils sont utilisés uniquement pour appeler l&apos;API officielle{" "}
                      <code className="text-gold-300">api.nuvio.tv</code>.
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label
                        htmlFor={emailFieldId}
                        className="text-xs font-bold text-mist-100 flex items-center gap-1.5"
                      >
                        <Mail className="w-3.5 h-3.5 text-gold-400" />
                        <span>Email Nuvio</span>
                      </label>
                      <input
                        ref={emailInputRef}
                        id={emailFieldId}
                        type="email"
                        required
                        name="nuvio-email"
                        autoComplete="username"
                        spellCheck={false}
                        placeholder="votre-email@exemple.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        onKeyDown={handleStep1Enter}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-surface border border-surface-border text-mist-100 text-sm focus:border-gold-500 focus:outline-hidden"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor={passwordFieldId}
                        className="text-xs font-bold text-mist-100 flex items-center gap-1.5"
                      >
                        <Lock className="w-3.5 h-3.5 text-gold-400" />
                        <span>Mot de passe</span>
                      </label>
                      <PasswordInput
                        id={passwordFieldId}
                        required
                        name="nuvio-password"
                        autoComplete="current-password"
                        placeholder="Votre mot de passe (6 car. min.)"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        onKeyDown={handleStep1Enter}
                        revealLabel="Afficher le mot de passe"
                        hideLabel="Masquer le mot de passe"
                      />
                    </div>
                  </div>

                  {loadingProfiles && (
                    <p
                      role="status"
                      className="flex items-center gap-2 text-xs text-mist-400 leading-relaxed"
                    >
                      <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin text-gold-400" />
                      <span>Recherche des profils de ce compte Nuvio…</span>
                    </p>
                  )}

                  {!loadingProfiles && currentVerifiedAuth && (
                    <p className="flex items-start gap-2 text-xs text-sage-400 leading-relaxed">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>
                        {currentVerifiedAuth.isNewAccount
                          ? "Compte Nuvio créé : ce mot de passe est désormais celui de votre compte."
                          : currentProfiles && currentProfiles.length > 0
                            ? `Compte Nuvio connecté : ${currentProfiles.length} profil${currentProfiles.length > 1 ? "s" : ""} trouvé${currentProfiles.length > 1 ? "s" : ""}. Choisissez-en un ci-dessous ou créez-en un nouveau.`
                            : "Compte Nuvio vérifié : ce mot de passe correspond bien à ce compte."}
                      </span>
                    </p>
                  )}

                  {currentProfiles && currentProfiles.length > 0 ? (
                    <div className="p-4 rounded-2xl bg-surface-elevated/70 border border-surface-border/50 space-y-3.5">
                      <div>
                        <span className="text-sm font-bold text-mist-100 flex items-center gap-2">
                          <UserPlus className="w-4 h-4 text-gold-400" />
                          <span>Profil Nuvio à configurer</span>
                        </span>
                        <p className="text-xs text-mist-400 mt-1 leading-relaxed">
                          Sélectionnez un profil existant pour le configurer avec Focale,
                          ou créez un nouveau profil ({currentProfiles.length}/{MAX_PROFILES} emplacements utilisés).
                        </p>
                      </div>

                      <div
                        role="radiogroup"
                        aria-label="Choix du profil Nuvio"
                        className="grid grid-cols-1 sm:grid-cols-2 gap-2"
                      >
                        {currentProfiles.map((profile) => {
                          const isSelected =
                            profileMode === "existing" &&
                            profileName.trim().toLowerCase() === profile.name.trim().toLowerCase();
                          return (
                            <button
                              key={profile.profile_index}
                              type="button"
                              role="radio"
                              aria-checked={isSelected}
                              onClick={() => {
                                setProfileMode("existing");
                                setProfileName(profile.name);
                                setErrorMessage("");
                              }}
                              className={`min-h-[44px] flex items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-gold-400/70 ${
                                isSelected
                                  ? "border-gold-400 bg-gold-500/15 text-mist-100"
                                  : "border-surface-border bg-surface/70 text-mist-300 hover:border-gold-500/40 hover:text-mist-100"
                              }`}
                            >
                              <span className="flex items-center gap-2.5 min-w-0">
                                <span
                                  className="h-3 w-3 rounded-full shrink-0 border border-white/15"
                                  style={{
                                    backgroundColor: profile.avatar_color_hex || "#E0B357",
                                  }}
                                />
                                <span className="text-sm font-semibold truncate">
                                  {profile.name}
                                </span>
                              </span>
                              <span className="text-[11px] text-mist-400 shrink-0">
                                Existant
                              </span>
                            </button>
                          );
                        })}

                        <button
                          type="button"
                          role="radio"
                          aria-checked={profileMode === "new"}
                          disabled={currentProfiles.length >= MAX_PROFILES}
                          onClick={() => {
                            setProfileMode("new");
                            const focaleTaken = currentProfiles.some(
                              (p) => p.name.trim().toLowerCase() === "focale",
                            );
                            setProfileName(focaleTaken ? "" : "FOCALE");
                            if (prefilledProfileKeyRef.current) {
                              clearPreviousAutoFill();
                            }
                            setErrorMessage("");
                          }}
                          className={`min-h-[44px] flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-gold-400/70 ${
                            currentProfiles.length >= MAX_PROFILES
                              ? "border-surface-border/50 bg-surface/40 text-mist-500 cursor-not-allowed opacity-60"
                              : profileMode === "new"
                                ? "border-gold-400 bg-gold-500/15 text-mist-100"
                                : "border-dashed border-surface-border bg-surface/50 text-mist-300 hover:border-gold-500/50 hover:text-mist-100"
                          }`}
                        >
                          <span className="flex items-center gap-2 text-sm font-semibold">
                            <UserPlus className="w-4 h-4 text-gold-400 shrink-0" />
                            <span>Créer un nouveau profil</span>
                          </span>
                          {currentProfiles.length >= MAX_PROFILES && (
                            <span className="text-[11px] text-mist-500 shrink-0">
                              Complet (6/6)
                            </span>
                          )}
                        </button>
                      </div>

                      {profileMode === "new" && currentProfiles.length < MAX_PROFILES ? (
                        <div className="space-y-2 pt-1">
                          <label
                            htmlFor={profileFieldId}
                            className="text-xs font-bold text-mist-100 block"
                          >
                            Nom du nouveau profil
                          </label>
                          <input
                            id={profileFieldId}
                            type="text"
                            name="nuvio-profile-name"
                            autoComplete="off"
                            spellCheck={false}
                            value={profileName}
                            onChange={(e) => setProfileName(e.target.value)}
                            onKeyDown={handleStep1Enter}
                            maxLength={30}
                            placeholder="FOCALE"
                            className="w-full px-3.5 py-2.5 rounded-xl bg-surface border border-surface-border text-mist-100 text-sm focus:border-gold-500 focus:outline-hidden"
                          />
                          <p className="text-xs text-mist-400 leading-relaxed">
                            Laissez vide pour utiliser « FOCALE ». Si ce nom existe déjà, le
                            profil correspondant sera réutilisé.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <p className="text-xs text-mist-400 leading-relaxed">
                            Le profil existant « <strong className="text-mist-200">{profileName}</strong> »
                            sera mis à jour : vos clés et liens déjà installés seront repris
                            automatiquement à l&apos;étape suivante.
                          </p>
                          {onSwitchToUpdate && (
                            <button
                              type="button"
                              onClick={onSwitchToUpdate}
                              className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-gold-300 underline decoration-gold-400/50 underline-offset-4 hover:text-gold-200"
                            >
                              <span>Juste actualiser les rubriques ou un lien ? Ouvrir la mise à jour rapide</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="p-4 rounded-2xl bg-surface-elevated/70 border border-surface-border/50 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                        <div>
                          <label
                            htmlFor={profileFieldId}
                            className="text-sm font-bold text-mist-100 flex items-center gap-2"
                          >
                            <UserPlus className="w-4 h-4 text-gold-400" />
                            <span>Nom du profil Nuvio à créer</span>
                          </label>
                          <p className="text-xs text-mist-400 mt-1 leading-relaxed">
                            L&apos;assistant crée ce profil sur votre compte Nuvio, ou le
                            réutilise s&apos;il porte déjà ce nom. Si votre compte existe déjà,
                            vos profils s&apos;afficheront automatiquement dès que l&apos;email et
                            le mot de passe seront saisis.
                          </p>
                        </div>
                        <input
                          id={profileFieldId}
                          type="text"
                          name="nuvio-profile-name"
                          autoComplete="off"
                          spellCheck={false}
                          value={profileName}
                          onChange={(e) => setProfileName(e.target.value)}
                          onKeyDown={handleStep1Enter}
                          maxLength={30}
                          placeholder="FOCALE"
                          aria-label="Nom du profil Nuvio à créer"
                          className="w-full sm:w-64 shrink-0 px-3.5 py-2.5 rounded-xl bg-surface border border-surface-border text-mist-100 text-sm focus:border-gold-500 focus:outline-hidden"
                        />
                      </div>

                      <p className="text-xs text-mist-400 leading-relaxed">
                        Ce nom est celui que vous retrouverez dans l&apos;application Nuvio,
                        une fois connecté.
                      </p>
                    </div>
                  )}
                </section>
              )}

              {step === 2 && (
                <section className="space-y-5">
                  <div>
                    <h4 className="display text-2xl text-mist-100">
                      2. Ajoutez vos clés API
                    </h4>
                    <p className="text-sm text-mist-400 mt-2 leading-relaxed">
                      Il vous faut au moins une clé de débrideur (TorBox,
                      AllDebrid, Real-Debrid ou Premiumize), celle du service
                      dont vous avez le compte : elle débride vos flux et
                      sert aussi à configurer Torrentio, Comet et vos addons
                      français. Les clés de
                      métadonnées (TMDB, TheTVDB et MDBList) enrichissent les
                      affiches, les fiches et les catalogues d&apos;AIO Metadata.
                      La clé TMDB est enregistrée dans votre profil : elle est
                      indispensable à l&apos;application Nuvio Desktop, qui
                      n&apos;en a pas d&apos;intégrée.
                    </p>
                  </div>

                  {reusedProfileSummary && (
                    <div className="p-3.5 rounded-2xl bg-sage-500/10 border border-sage-500/35 text-xs text-sage-200 flex items-start gap-2.5 leading-relaxed">
                      <CheckCircle2 className="w-4 h-4 text-sage-400 shrink-0 mt-0.5" />
                      <span>
                        Profil existant «{" "}
                        <strong className="text-mist-100">{reusedProfileSummary.profileName}</strong>{" "}
                        » repris : {formatFrenchList(reusedProfileSummary.items)} déjà pré-rempli
                        {reusedProfileSummary.items.length > 1 ? "s" : ""}. Modifiez uniquement ce
                        que vous souhaitez changer.
                      </span>
                    </div>
                  )}

                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-surface-border/60 pb-2">
                      <div>
                        <h5 className="text-xs font-bold uppercase tracking-wider text-gold-300">
                          1. Votre débrideur (un seul suffit)
                        </h5>
                        <p className="text-xs text-mist-400 mt-0.5">
                          Sélectionnez le service dont vous avez un compte : les autres peuvent rester vides.
                        </p>
                      </div>
                      {selectedDebridNames && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-sage-500/35 bg-sage-500/15 px-2.5 py-1 text-xs font-semibold text-sage-300">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{selectedDebridNames}</span>
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div
                        role="tablist"
                        aria-label="Choisir votre débrideur"
                        className="flex flex-wrap gap-2"
                      >
                        {DEBRID_TABS.map((tab, tabIndex) => {
                          const hasKey =
                            (tab.id === "torbox" && Boolean(torboxKey.trim())) ||
                            (tab.id === "alldebrid" && Boolean(alldebridKey.trim())) ||
                            (tab.id === "realdebrid" && Boolean(realdebridKey.trim())) ||
                            (tab.id === "premiumize" && Boolean(premiumizeKey.trim()));
                          const isSelected = !showAllDebrids && activeDebridTab === tab.id;
                          return (
                            <button
                              key={tab.id}
                              id={`cfg-debrid-tab-${tab.id}`}
                              type="button"
                              role="tab"
                              aria-selected={isSelected}
                              aria-controls={`cfg-debrid-panel-${tab.id}`}
                              tabIndex={isSelected || (showAllDebrids && tabIndex === 0) ? 0 : -1}
                              onClick={() => {
                                setShowAllDebrids(false);
                                setActiveDebridTab(tab.id);
                              }}
                              onKeyDown={(event) => {
                                if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
                                event.preventDefault();
                                const delta = event.key === "ArrowRight" ? 1 : -1;
                                const next =
                                  DEBRID_TABS[
                                    (tabIndex + delta + DEBRID_TABS.length) % DEBRID_TABS.length
                                  ];
                                setShowAllDebrids(false);
                                setActiveDebridTab(next.id);
                                document.getElementById(`cfg-debrid-tab-${next.id}`)?.focus();
                              }}
                              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-gold-400/70 ${
                                isSelected
                                  ? "border-gold-400 bg-gold-500/15 text-mist-100"
                                  : "border-surface-border bg-surface/70 text-mist-300 hover:border-gold-500/40 hover:text-mist-100"
                              }`}
                            >
                              {hasKey && <CheckCircle2 className="w-3.5 h-3.5 text-sage-400 shrink-0" />}
                              <span>{tab.label}</span>
                              {"badge" in tab && tab.badge && !hasKey && (
                                <span className="rounded-full bg-ink-900/90 px-1.5 py-0.5 font-mono text-[10px] text-gold-300">
                                  {tab.badge}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowAllDebrids((current) => !current)}
                        className="min-h-[36px] text-xs font-semibold text-mist-400 hover:text-mist-200 underline decoration-dotted px-1.5"
                      >
                        {showAllDebrids
                          ? "Afficher un seul débrideur"
                          : "J'utilise plusieurs débrideurs"}
                      </button>
                    </div>

                    {(showAllDebrids || activeDebridTab === "torbox") && (
                      <div
                        id="cfg-debrid-panel-torbox"
                        role={showAllDebrids ? undefined : "tabpanel"}
                        aria-labelledby={showAllDebrids ? undefined : "cfg-debrid-tab-torbox"}
                      >
                        <GuideField
                          label="TorBox"
                          description="Débride vos flux via votre compte TorBox. Nuvio l'intègre nativement (avec Bibliothèque → Cloud), et le parrainage offre jusqu'à 84 jours."
                          value={torboxKey}
                          placeholder="Collez votre clé API TorBox…"
                          guide={PROVIDER_GUIDES.torbox}
                          secret
                          onChange={(value) => {
                            setTorboxKey(value);
                            setMissingKeysWarning(null);
                          }}
                        />
                      </div>
                    )}
                    {(showAllDebrids || activeDebridTab === "alldebrid") && (
                      <div
                        id="cfg-debrid-panel-alldebrid"
                        role={showAllDebrids ? undefined : "tabpanel"}
                        aria-labelledby={showAllDebrids ? undefined : "cfg-debrid-tab-alldebrid"}
                      >
                        <GuideField
                          label="AllDebrid"
                          description="Votre clé AllDebrid alimente Torrentio, Comet et UwU-FR, comme celle de TorBox. Vous pouvez renseigner plusieurs débrideurs si vous avez plusieurs comptes."
                          value={alldebridKey}
                          placeholder="Collez votre clé API AllDebrid…"
                          guide={PROVIDER_GUIDES.alldebrid}
                          secret
                          onChange={(value) => {
                            setAlldebridKey(value);
                            setMissingKeysWarning(null);
                          }}
                        >
                          <DebridKeyTest
                            apiKey={alldebridKey}
                            label="AllDebrid"
                            hint="Le test part de votre navigateur : il vérifie la clé et que votre connexion n'est pas bloquée par AllDebrid."
                            check={checkAlldebridKey}
                          />
                        </GuideField>
                      </div>
                    )}
                    {(showAllDebrids || activeDebridTab === "realdebrid") && (
                      <div
                        id="cfg-debrid-panel-realdebrid"
                        role={showAllDebrids ? undefined : "tabpanel"}
                        aria-labelledby={showAllDebrids ? undefined : "cfg-debrid-tab-realdebrid"}
                      >
                        <GuideField
                          label="Real-Debrid"
                          description="Votre clé Real-Debrid alimente Torrentio et Comet. Nuvio l'accepte aussi dans votre profil, sans l'afficher dans ses services connectés."
                          value={realdebridKey}
                          placeholder="Collez votre jeton privé Real-Debrid…"
                          guide={PROVIDER_GUIDES.realdebrid}
                          secret
                          onChange={(value) => {
                            setRealdebridKey(value);
                            setMissingKeysWarning(null);
                          }}
                        />
                      </div>
                    )}
                    {(showAllDebrids || activeDebridTab === "premiumize") && (
                      <div
                        id="cfg-debrid-panel-premiumize"
                        role={showAllDebrids ? undefined : "tabpanel"}
                        aria-labelledby={showAllDebrids ? undefined : "cfg-debrid-tab-premiumize"}
                      >
                        <GuideField
                          label="Premiumize"
                          description="Votre clé Premiumize alimente Torrentio et Comet. Nuvio l'intègre nativement, comme TorBox."
                          value={premiumizeKey}
                          placeholder="Collez votre clé API Premiumize…"
                          guide={PROVIDER_GUIDES.premiumize}
                          secret
                          onChange={(value) => {
                            setPremiumizeKey(value);
                            setMissingKeysWarning(null);
                          }}
                        >
                          <DebridKeyTest
                            apiKey={premiumizeKey}
                            label="Premiumize"
                            hint="Le test part de votre navigateur : il vérifie la clé et que votre abonnement est actif."
                            check={checkPremiumizeKey}
                          />
                        </GuideField>
                      </div>
                    )}
                  </div>

                  <div className="space-y-3 pt-2">
                    <div className="border-b border-surface-border/60 pb-2">
                      <h5 className="text-xs font-bold uppercase tracking-wider text-gold-300">
                        2. Métadonnées (TMDB recommandé, TVDB et MDBList optionnels)
                      </h5>
                      <p className="text-xs text-mist-400 mt-0.5">
                        Affiches, résumés, notes et catalogues français dans AIO Metadata et Nuvio Desktop.
                      </p>
                    </div>

                    <GuideField
                      label="TMDB (fortement recommandé)"
                      description="Affiches, résumés, notes et métadonnées de films en français. Clé reprise dans le profil : indispensable à l'application Nuvio Desktop, qui n'a pas de clé TMDB intégrée."
                      value={tmdbKey}
                      placeholder="Collez votre clé API TMDB…"
                      guide={PROVIDER_GUIDES.tmdb}
                      secret
                      onChange={(value) => {
                        setTmdbKey(value);
                        setMissingKeysWarning(null);
                      }}
                    />
                    <GuideField
                      label="TVDB (optionnel)"
                      description="Métadonnées séries, saisons, épisodes et collections TV."
                      value={tvdbKey}
                      placeholder="Collez votre clé API TVDB…"
                      guide={PROVIDER_GUIDES.tvdb}
                      secret
                      onChange={setTvdbKey}
                    />
                    <GuideField
                      label="MDBList (optionnel)"
                      description="Croise les notes IMDb, Rotten Tomatoes (critiques et public), Metacritic, Letterboxd, Trakt et TMDB sur une seule fiche."
                      value={mdblistKey}
                      placeholder="Collez votre clé API MDBList…"
                      guide={PROVIDER_GUIDES.mdblist}
                      secret
                      onChange={setMdblistKey}
                    />
                  </div>

                  <div className="p-4 rounded-2xl bg-gold-500/10 border border-gold-500/20 text-xs text-mist-300 leading-relaxed">
                    <p>
                      <strong className="text-mist-100">
                        Configuration automatique :
                      </strong>{" "}
                      votre clé de débrideur personnalise Torrentio, Comet et vos
                      addons français, et
                      vos clés TMDB, TheTVDB et MDBList sont injectées dans votre
                      configuration AIO Metadata lors de l&apos;envoi à Nuvio.
                    </p>
                  </div>

                  {missingKeysWarning && (
                    <div
                      role="alert"
                      className="p-4 rounded-2xl bg-gold-500/10 border border-gold-500/50 space-y-3"
                    >
                      <div className="flex items-start gap-2.5">
                        <AlertCircle className="w-4 h-4 text-gold-400 shrink-0 mt-0.5" />
                        <div className="text-xs text-mist-200 leading-relaxed space-y-2">
                          <p className="font-bold text-mist-100">
                            {missingKeysWarning.debrid && missingKeysWarning.tmdb
                              ? "Vous n'avez renseigné ni clé de débrideur, ni clé TMDB. Voulez-vous continuer ?"
                              : missingKeysWarning.debrid
                                ? "Vous n'avez renseigné aucune clé de débrideur. Voulez-vous continuer ?"
                                : "Vous n'avez pas renseigné votre clé API TMDB. Voulez-vous continuer ?"}
                          </p>
                          {missingKeysWarning.debrid && (
                            <p>
                              Sans clé de débrideur (TorBox, AllDebrid,
                              Real-Debrid ou Premiumize), aucun
                              flux vidéo ne se lancera : c&apos;est elle qui
                              débride les liens trouvés par Torrentio, Comet et
                              vos addons français.
                            </p>
                          )}
                          {missingKeysWarning.tmdb && (
                            <p>
                              Sans clé API TMDB, les catalogues des collections
                              resteront vides dans l&apos;application Nuvio
                              Desktop, et les affiches comme les fiches seront
                              moins complètes sur mobile et TV.
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-col sm:flex-row sm:justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setMissingKeysWarning(null);
                            scrollContainerRef.current?.scrollTo({ top: 0, behavior: "smooth" });
                          }}
                          className="w-full sm:w-auto min-h-[40px] rounded-lg border border-surface-border bg-surface px-4 py-2 text-xs font-bold text-mist-200 hover:bg-surface-hover focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-gold-400/70 transition-colors"
                        >
                          {missingKeysWarning.debrid && missingKeysWarning.tmdb
                            ? "Saisir mes clés"
                            : "Saisir ma clé"}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMissingKeysWarning(null);
                            setStep((currentStep) => (currentStep + 1) as WizardStep);
                          }}
                          className="w-full sm:w-auto min-h-[40px] rounded-lg border border-gold-500/40 bg-gold-500/20 px-4 py-2 text-xs font-bold text-gold-200 hover:bg-gold-500/30 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-gold-400/70 transition-colors"
                        >
                          Continuer quand même
                        </button>
                      </div>
                    </div>
                  )}
                </section>
              )}

              {step === 3 && (
                <section className="space-y-5">
                  <div>
                    <h4 className="display text-2xl text-mist-100">
                      3. Vos addons
                    </h4>
                    <p className="text-sm text-mist-400 mt-2 leading-relaxed">
                      Votre configuration AIO Metadata se crée ici, en un clic,
                      avec les clés de l&apos;étape 2. Pour Lumio et StreamFusion,
                      la configuration se fait chez eux : vous copiez leur lien de
                      manifest et vous le collez ici. Les autres addons français
                      se configurent automatiquement, sans rien à coller.
                    </p>
                  </div>

                  {reusedProfileSummary && (
                    <div className="p-3.5 rounded-2xl bg-sage-500/10 border border-sage-500/35 text-xs text-sage-200 flex items-start gap-2.5 leading-relaxed">
                      <CheckCircle2 className="w-4 h-4 text-sage-400 shrink-0 mt-0.5" />
                      <span>
                        Liens existants du profil «{" "}
                        <strong className="text-mist-100">{reusedProfileSummary.profileName}</strong>{" "}
                        » repris automatiquement lorsqu&apos;ils étaient déjà installés.
                      </span>
                    </div>
                  )}

                  <AioMetadataField
                    value={aioMetadataUrl}
                    onChange={(nextUrl) => {
                      setAioMetadataUrl(nextUrl);
                      setAioPendingWarning(false);
                    }}
                    password={protectionPassword}
                    onPasswordChange={(nextPassword) => {
                      setProtectionPassword(nextPassword);
                      setAioPendingWarning(false);
                    }}
                    onGenerate={createAioMetadataConfig}
                  />

                  <GuideField
                    label="Lumio"
                    badge="Recommandé VF/VOSTFR"
                    description="Films et séries en VF et VOSTFR via votre profil Lumio. Dans le nouveau Lumio (mylumio.tv), ouvrez Installation → Nuvio et copiez le « Lien d'installation »."
                    value={lumioManifestUrl}
                    placeholder="https://mylumio.tv/xxxxxx/manifest.json"
                    guide={PROVIDER_GUIDES.lumio}
                    onChange={setLumioManifestUrl}
                  >
                    <ManifestVerifyControl
                      name="Lumio"
                      rawUrl={lumioManifestUrl}
                      resolveUrl={buildLumioUrl}
                      invalidMessage="Lien invalide : collez le Lien d'installation Nuvio de votre profil Lumio (commence par https:// et se termine par /manifest.json)."
                      allowCopy
                    />
                  </GuideField>

                  <div className="p-4 rounded-2xl bg-surface-elevated/70 border border-surface-border/50 space-y-3">
                    <div>
                      <label
                        htmlFor={bingecatFieldId}
                        className="text-sm font-bold text-mist-100 flex flex-wrap items-center gap-2"
                      >
                        <Sparkles className="w-4 h-4 text-gold-400" />
                        <span>Bingecat (facultatif)</span>
                        {validBingecatUrl && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-sage-500/35 bg-sage-500/15 px-2 py-0.5 text-[11px] font-semibold text-sage-300">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Lien saisi</span>
                          </span>
                        )}
                      </label>
                      <p className="text-xs text-mist-400 mt-1 leading-relaxed">
                        Remplit les rangées « Pour vous » (recommandations,
                        « parce que vous avez regardé », nouveautés) à partir de
                        votre historique. Créez un compte sur
                        bingecat.com, configurez votre addon, puis collez son lien de
                        manifest ci-dessous.
                      </p>
                    </div>
                    <input
                      id={bingecatFieldId}
                      type="text"
                      name="bingecat-manifest"
                      autoComplete="off"
                      spellCheck={false}
                      inputMode="url"
                      value={bingecatManifestUrl}
                      onChange={(event) => setBingecatManifestUrl(event.target.value)}
                      placeholder="https://bingecat.com/stremio/…/manifest.json"
                      aria-label="Lien de manifest Bingecat"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface border border-surface-border text-mist-100 text-sm placeholder-mist-500 focus:border-gold-500 focus:outline-hidden"
                    />
                    <div className="flex flex-wrap items-center gap-3">
                      <a
                        href="https://bingecat.com/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-gold-300 hover:text-gold-200"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Ouvrir Bingecat</span>
                      </a>
                    </div>
                    <ManifestVerifyControl
                      name="Bingecat"
                      rawUrl={bingecatManifestUrl}
                      resolveUrl={normaliseBingecatManifestUrl}
                      invalidMessage="Lien invalide : collez le lien de manifest Bingecat (https://bingecat.com/stremio/…/manifest.json)."
                    />
                  </div>

                  <div className="p-4 rounded-2xl bg-surface-elevated/70 border border-surface-border/50 space-y-3">
                    <div>
                      <div className="text-sm font-bold text-mist-100 flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-gold-400" />
                        <span>Addons français complémentaires</span>
                      </div>
                      <p className="text-xs text-mist-400 mt-1 leading-relaxed">
                        Les addons francophones de la communauté StremioFR, en
                        plus de Torrentio et Comet. Tous lisent les clés saisies
                        à l&apos;étape 2 : l&apos;assistant écrit leur lien de
                        manifest à votre place, vous n&apos;avez rien à ouvrir ni
                        à coller.
                      </p>
                    </div>

                    <div className="space-y-2">
                      <AddonToggle
                        name="Loostream"
                        description="Sources francophones lues en direct (miroirs Netflix, Prime et Disney+, StreamFlix, Movix) en VF et VOSTFR, sans débrideur."
                        checked={includeLoostream}
                        onChange={setIncludeLoostream}
                        blockedReason={
                          hasTmdbKey ? undefined : "Clé TMDB requise à l'étape 2."
                        }
                        onGoToKeys={hasTmdbKey ? undefined : () => setStep(2)}
                      />
                      <AddonToggle
                        name="UwU-FR"
                        description="Animés en VF et VOSTFR, depuis les trackers francophones et Nyaa. À activer si vous regardez des animés."
                        checked={includeUwuFr}
                        onChange={setIncludeUwuFr}
                        blockedReason={
                          canUseUwuFr && hasTmdbKey
                            ? undefined
                            : "Clés TorBox ou AllDebrid, et clé TMDB, requises à l'étape 2."
                        }
                        onGoToKeys={canUseUwuFr && hasTmdbKey ? undefined : () => setStep(2)}
                      />
                    </div>

                    <p className="text-xs text-mist-400 leading-relaxed">
                      Loostream affiche « {profileName.trim() || "FOCALE"} » (le nom
                      de votre profil Nuvio) comme pseudo : changez ce nom à
                      l&apos;étape 1 pour le modifier. Torrentio est déjà installé
                      par l&apos;assistant, avec votre clé de débrideur.
                    </p>
                  </div>

                  <GuideField
                    label="StreamFusion (facultatif)"
                    description="Agrégateur de trackers français et de services de débridage. Sa configuration vit chez StreamFusion (compte et mot de passe) : l'assistant ne peut pas la créer, il recopie le lien de manifest que vous lui donnez."
                    value={streamFusionManifestUrl}
                    placeholder="https://streamfusion.stremio-epsilon.ca/xxxxxx/manifest.json"
                    guide={PROVIDER_GUIDES.streamfusion}
                    onChange={setStreamFusionManifestUrl}
                  >
                    <ManifestVerifyControl
                      name="StreamFusion"
                      rawUrl={streamFusionManifestUrl}
                      resolveUrl={buildStreamFusionUrl}
                      invalidMessage="Lien invalide : collez l'URL complète du manifest StreamFusion (commence par https:// et se termine par /manifest.json)."
                    />
                  </GuideField>

                  {aioPendingWarning && (
                    <div
                      role="alert"
                      className="p-4 rounded-2xl bg-gold-500/10 border border-gold-500/50 space-y-3"
                    >
                      <div className="flex items-start gap-2.5">
                        <AlertCircle className="w-4 h-4 text-gold-400 shrink-0 mt-0.5" />
                        <div className="text-xs text-mist-200 leading-relaxed space-y-1">
                          <p className="font-bold text-mist-100">
                            Votre configuration AIO Metadata n&apos;est pas encore créée.
                          </p>
                          <p>
                            Vous avez saisi un mot de passe de protection, mais vous
                            n&apos;avez pas encore cliqué sur « Créer ma configuration AIO
                            Metadata » en haut de cette étape. Sans cela, l&apos;instance
                            publique sera installée sans vos clés ni vos classements France.
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-col sm:flex-row sm:justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setAioPendingWarning(false);
                            scrollContainerRef.current?.scrollTo({ top: 0, behavior: "smooth" });
                          }}
                          className="w-full sm:w-auto min-h-[40px] rounded-lg border border-surface-border bg-surface px-4 py-2 text-xs font-bold text-mist-200 hover:bg-surface-hover transition-colors"
                        >
                          Remonter la créer
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAioPendingWarning(false);
                            setStep(4);
                          }}
                          className="w-full sm:w-auto min-h-[40px] rounded-lg border border-gold-500/40 bg-gold-500/20 px-4 py-2 text-xs font-bold text-gold-200 hover:bg-gold-500/30 transition-colors"
                        >
                          Continuer sans AIO Metadata personnalisé
                        </button>
                      </div>
                    </div>
                  )}
                </section>
              )}

              {step === 4 && (
                <section className="space-y-5">
                  <div>
                    <h4 className="display text-2xl text-mist-100">
                      4. Vérifiez puis envoyez à Nuvio
                    </h4>
                    <p className="text-sm text-mist-400 mt-2 leading-relaxed">
                      Dernière vérification avant d&apos;ajouter les collections
                      françaises et les addons de base dans votre profil
                      Nuvio.
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-ink-900/80 border border-surface-border/40 text-xs text-mist-400 space-y-2">
                    <strong className="text-mist-100 block font-semibold">
                      Ce qui sera envoyé :
                    </strong>
                    <div>
                      • <span className="text-mist-300">Profil Nuvio</span> :{" "}
                      « {profileName.trim() || "FOCALE"} » (créé s&apos;il n&apos;existe
                      pas, réutilisé sinon). Vos clés TMDB et MDBList y sont reprises de
                      l&apos;étape 2, ainsi que votre clé de débrideur (TorBox,
                      Real-Debrid ou Premiumize) si vous en avez une : Nuvio
                      Desktop en a besoin.
                    </div>
                    <div>
                      • <span className="text-mist-300">Réglages</span> : tout en
                      français par défaut, sur téléviseur, mobile et ordinateur :
                      métadonnées TMDB, sous-titres français (mode forcé), piste
                      audio française d&apos;abord et notes externes MDBList
                      activées. Les clients Nuvio arrivent en anglais, sans
                      préférence de langue et sans notes.
                    </div>
                    <div>
                      •{" "}
                      <span className="text-mist-300">
                        Écran d&apos;accueil en français
                      </span>{" "}
                      : {collectionCounts.collections} catégories et{" "}
                      {collectionCounts.folders} rubriques ({collectionCounts.sources.toLocaleString("fr-FR")} rangées).
                    </div>
                    <div>
                      • <span className="text-mist-300">AIO Metadata</span> :{" "}
                      {validAioUrl
                        ? "votre configuration personnalisée"
                        : aioMetadataUrl.trim()
                          ? "lien incomplet (doit se terminer par /manifest.json) : l'instance publique sera utilisée"
                          : "instance publique, sans vos clés ni vos catalogues"}
                      .
                    </div>
                    <div>
                      • <span className="text-mist-300">Lumio</span> :{" "}
                      {validLumioUrl
                        ? "votre profil (lien fourni)"
                        : lumioManifestUrl.trim()
                          ? "lien incomplet (doit se terminer par /manifest.json)"
                          : "non installé (aucun lien fourni)"}
                      .
                    </div>
                    {bingecatManifestUrl.trim() && (
                      <div>
                        • <span className="text-mist-300">Bingecat</span> :{" "}
                        {validBingecatUrl
                          ? "votre lien (remplit les rangées « Pour vous »)"
                          : "lien invalide (ignoré)"}
                        .
                      </div>
                    )}
                    <div>
                      • <span className="text-mist-300">Addons français</span> :{" "}
                      {autoFrenchAddons.length > 0 || validStreamFusionUrl
                        ? [
                            autoFrenchAddons.length > 0
                              ? `${formatFrenchList(autoFrenchAddons)} (configuré${autoFrenchAddons.length > 1 ? "s" : ""} automatiquement)`
                              : "",
                            validStreamFusionUrl ? "StreamFusion (votre lien)" : "",
                          ]
                            .filter(Boolean)
                            .join(" + ")
                        : streamFusionManifestUrl.trim()
                          ? "lien StreamFusion incomplet (doit se terminer par /manifest.json)"
                          : "aucun addon complémentaire sélectionné"}
                      .
                    </div>
                    <div>
                      • <span className="text-mist-300">Débrideur</span> :{" "}
                      {selectedDebridNames
                        ? `${selectedDebridNames} : ${
                            selectedDebridNames.includes(" et ") ? "clés placées" : "clé placée"
                          } dans Torrentio, Comet et vos addons compatibles`
                        : "aucune clé fournie : Torrentio et Comet seront installés sans débrideur"}
                      .
                    </div>
                    <div>
                      • <span className="text-mist-300">Addons de base</span> : Cinemeta,
                      OpenSubtitles v3, SubSense (sous-titres français),
                      AIO Metadata, Torrentio et Comet
                      {selectedDebridNames ? " (avec votre débrideur)" : " (sans débrideur)"}
                      {frenchAddons.length > 0
                        ? `, plus ${formatFrenchList(frenchAddons)}.`
                        : "."}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleSendToNuvio}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-gold-400 py-3.5 text-sm font-semibold text-ink transition-colors hover:bg-gold-300"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Envoyer à Nuvio</span>
                  </button>
                </section>
              )}
              <div className="flex items-center justify-between gap-3 pt-2 border-t border-surface-border/60">
                <button
                  type="button"
                  onClick={goToPreviousStep}
                  disabled={step === 1}
                  className="inline-flex min-h-[44px] items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-mist-300 glass-panel hover:bg-surface-hover disabled:opacity-40 disabled:cursor-not-allowed border border-surface-border transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Précédent</span>
                </button>
                {step < totalSteps && (
                  <button
                    type="button"
                    onClick={goToNextStep}
                    disabled={step === 1 && verifyingAccount}
                    className="inline-flex min-h-[44px] items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-ink bg-gold-400 hover:bg-gold-300 shadow-glow transition-colors disabled:opacity-60 disabled:cursor-wait"
                  >
                    {step === 1 && verifyingAccount ? (
                      <>
                        <span>Vérification du compte…</span>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      </>
                    ) : (
                      <>
                        <span>Suivant</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          )}

          {viewState === "installing" && (
            <div className="py-12 text-center space-y-6 animate-in fade-in">
              <div className="w-16 h-16 rounded-2xl bg-gold-600/20 border border-gold-500/40 flex items-center justify-center mx-auto shadow-glow text-gold-400 animate-pulse">
                <Loader2 className="w-8 h-8 animate-spin" />
              </div>

              <div>
                <h4 className="display text-2xl text-mist-100">
                  {progressState.step}
                </h4>
                <p className="text-xs text-mist-400 mt-1.5">
                  {progressState.details}
                </p>
              </div>

              <div className="max-w-md mx-auto w-full bg-surface-elevated h-3 rounded-full overflow-hidden border border-surface-border p-[1px]">
                <div
                  className="h-full rounded-full bg-gold-400 transition-all duration-500"
                  style={{ width: `${progressState.percent}%` }}
                />
              </div>

              <div className="text-xs text-mist-500">
                Envoi sécurisé vers Nuvio. Merci de patienter quelques
                secondes…
              </div>
            </div>
          )}

          {viewState === "success" && (
            <div className="py-8 text-center space-y-6 animate-in fade-in">
              <div className="w-16 h-16 rounded-2xl bg-sage-500/20 border border-sage-500/40 flex items-center justify-center mx-auto text-sage-400 shadow-glow">
                <CheckCircle2 className="w-9 h-9" />
              </div>

              <div>
                <h4 className="display text-3xl text-mist-100">
                  {createdNewAccount
                    ? "Compte créé et configuré !"
                    : "Configuration envoyée !"}
                </h4>
                <p className="text-sm text-mist-300 mt-2 max-w-md mx-auto">
                  Votre profil Nuvio contient maintenant{" "}
                  {formatFrenchList(installedContents)}.
                </p>
                {settingsNotice && (
                  <p className="text-xs text-mist-400 mt-3 max-w-md mx-auto leading-relaxed">
                    {settingsNotice}
                  </p>
                )}
              </div>

              <div className="p-4 rounded-2xl bg-surface-elevated/80 border border-surface-border text-xs text-mist-300 text-left space-y-2.5 max-w-md mx-auto">
                <span className="font-bold text-mist-100 flex items-center gap-1.5">
                  <Tv className="w-4 h-4 text-gold-400" />
                  <span>Connexion sur vos appareils :</span>
                </span>
                <ol className="list-decimal list-inside space-y-1.5 text-mist-400">
                  <li>Téléchargez et ouvrez l&apos;application Nuvio.</li>
                  <li>
                    Connectez-vous avec :{" "}
                    <strong className="text-mist-100">{email}</strong>.
                  </li>
                  <li>
                    Sélectionnez le profil{" "}
                    <strong className="text-sage-400">{targetProfileName}</strong>.
                  </li>
                  <li>Tout est prêt, bon visionnage !</li>
                </ol>
              </div>

              {undoState && (
                <div className="max-w-md mx-auto w-full">
                  <AddonsUndoPanel
                    snapshot={undoState.snapshot}
                    onRestore={async () => {
                      await NuvioApi.restoreAddons(
                        undoState.token,
                        undoState.profileIndex,
                        undoState.snapshot.addons,
                      );
                    }}
                  />
                </div>
              )}

              {torboxKey.trim() && (
                <p className="text-[11px] leading-relaxed text-mist-400 max-w-md mx-auto">
                  Fichiers TorBox personnels : votre clé active l&apos;onglet{" "}
                  <strong className="text-mist-200">Bibliothèque → Cloud</strong>{" "}
                  dans Nuvio, où vos torrents ajoutés manuellement se lancent
                  directement même lorsqu&apos;aucun addon ne les retrouve sur la
                  fiche d&apos;un épisode.
                </p>
              )}

              <p className="text-[11px] leading-relaxed text-mist-500 max-w-md mx-auto">
                Suivi Trakt (facultatif) : Nuvio est déjà réglé pour s&apos;y
                appuyer, mais la connexion à votre compte Trakt se fait dans
                l&apos;application (Réglages → Intégrations → Trakt) et ne peut pas
                être préparée d&apos;ici.{" "}
                <Link
                  href="/tutoriel#trakt"
                  className="text-mist-300 underline decoration-line underline-offset-4 transition-colors hover:text-gold-300"
                >
                  Voir le tutoriel Trakt
                </Link>
                .
              </p>

              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-8 py-3 rounded-xl font-bold text-ink bg-gold-400 hover:bg-gold-300 shadow-glow transition-all"
              >
                Fermer
              </button>

              <p className="text-xs leading-relaxed text-mist-400 max-w-md mx-auto">
                Focale est un projet bénévole, sans compte, sans suivi et sans
                publicité. Si le profil vous sert, une étoile sur le dépôt aide
                d&apos;autres francophones à le trouver :{" "}
                <a
                  href={SITE.repo}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-bold text-mist-200 underline decoration-line underline-offset-4 transition-colors hover:text-gold-300"
                >
                  <Star className="h-3.5 w-3.5 text-gold-400" />
                  github.com/Shika34/focale
                </a>
                .
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
