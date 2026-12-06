"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Info,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
  Sparkles,
  UserPlus,
  X,
} from "lucide-react";
import { getStats } from "@/lib/nuvio-data";
import {
  NuvioApi,
  type NuvioProfile,
  validateNuvioCredentials,
  type NuvioAddonInstall,
} from "@/lib/nuvio-api";
import { buildProvidedManifestUrl, debridUsableBy } from "@/lib/manifest-urls";
import {
  attachBingecatRows,
  bingecatRows,
  normaliseBingecatManifestUrl,
  type BingecatManifest,
} from "@/lib/bingecat";
import {
  AIO_BASE_URL,
  aioConfigUuid,
  aioLoadErrorMessage,
  mergeFrenchCatalogs,
  type AioCatalog,
  type AioConfig,
} from "@/lib/aio-update";
import { spotlightArtVersion, versionSpotlightArt } from "@/lib/spotlight-art";
import { preflightManifests } from "@/lib/manifest-preflight";
import {
  COLLECTIONS_UPDATE_SOURCE,
  findProfileByName,
  profileNotFoundMessage,
  signInErrorMessage,
} from "@/lib/collections-update";
import {
  addonsNeedingManifestUrl,
  ASSISTANT_ONLY_ADDONS,
  type AddonUpgrade,
  findRetiredAddons,
  findUpgradableAddons,
  type FocaleAddon,
  neededKeys,
  type RetiredAddon,
  splitFocaleAddons,
  storedDebridKey,
  storedTmdbKey,
} from "@/lib/focale-addons";
import type { AddonsSnapshot } from "@/lib/addons-backup";
import { AddonsUndoPanel } from "@/components/AddonsUndoPanel";

interface CollectionsUpdateModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type UpdateView = "form" | "addons" | "updating" | "success";

/** Débrideurs dont la clé sert à générer les manifests du pack. */
const DEBRID_PROVIDERS = [
  { id: "torbox", label: "TorBox" },
  { id: "alldebrid", label: "AllDebrid" },
  { id: "realdebrid", label: "Real-Debrid" },
  { id: "premiumize", label: "Premiumize" },
] as const;

type DebridProviderId = (typeof DEBRID_PROVIDERS)[number]["id"];

interface UpdateTarget {
  token: string;
  profileIndex: number;
  profileName: string;
}

/**
 * Fenêtre de mise à jour d'un profil Nuvio déjà configuré : les collections du
 * profil sont remplacées par celles du site, puis les addons du pack qui
 * manquent sont proposés à l'installation, aucun n'étant coché d'avance. Les
 * clés déjà enregistrées dans le profil sont réutilisées telles quelles, jamais
 * redemandées, et une seule clé de chaque type sert à tous les addons cochés.
 */
export function CollectionsUpdateModal({ isOpen, onClose }: CollectionsUpdateModalProps) {
  if (!isOpen) return null;
  return <CollectionsUpdateDialog onClose={onClose} />;
}

function CollectionsUpdateDialog({ onClose }: { onClose: () => void }) {
  const stats = getStats();

  const [viewState, setViewState] = useState<UpdateView>("form");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [profileName, setProfileName] = useState("FOCALE");
  const [errorMessage, setErrorMessage] = useState("");
  const [progressState, setProgressState] = useState({
    step: "Initialisation",
    percent: 0,
    details: "Préparation des collections…",
  });

  /** Profil visé, une fois les identifiants vérifiés. */
  const [target, setTarget] = useState<UpdateTarget | null>(null);
  const [installedAddons, setInstalledAddons] = useState<FocaleAddon[]>([]);
  const [missingAddons, setMissingAddons] = useState<FocaleAddon[]>([]);
  const [retiredAddons, setRetiredAddons] = useState<RetiredAddon[]>([]);
  const [upgradableAddons, setUpgradableAddons] = useState<AddonUpgrade[]>([]);
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  /** Liens de manifest saisis pour Lumio, StreamFusion et Bingecat. */
  const [manifestUrls, setManifestUrls] = useState<Record<string, string>>({});
  /** Clé TMDB lue dans le profil : le formulaire ne la redemande pas. */
  const [storedTmdb, setStoredTmdb] = useState("");
  /** Clé de débrideur lue dans le profil, avec le fournisseur qui l'a déposée. */
  const [storedDebrid, setStoredDebrid] = useState<{
    provider: string;
    label: string;
    key: string;
  } | null>(null);
  const [debridProvider, setDebridProvider] = useState<DebridProviderId>("torbox");
  const [debridKey, setDebridKey] = useState("");
  const [tmdbKey, setTmdbKey] = useState("");
  const [installedNames, setInstalledNames] = useState<string[]>([]);
  const [upgradedNames, setUpgradedNames] = useState<string[]>([]);
  const [removedNames, setRemovedNames] = useState<string[]>([]);
  /** Addons cochés ou actualisés dont le manifest n'a pas répondu : installés nulle part. */
  const [skippedNames, setSkippedNames] = useState<string[]>([]);
  /**
   * Addons d'avant la mise à jour, avec la session qui permet de les remettre
   * en place si de nouveaux addons ont été écrits dans le profil.
   */
  const [undoState, setUndoState] = useState<{
    token: string;
    profileIndex: number;
    snapshot: AddonsSnapshot;
  } | null>(null);
  /** Identifiant de la configuration AIO Metadata installée, s'il y en a une. */
  const [aioUuid, setAioUuid] = useState<string | null>(null);
  const [aioPassword, setAioPassword] = useState("");
  const [aioBusy, setAioBusy] = useState(false);
  const [aioNotice, setAioNotice] = useState<{ ok: boolean; text: string } | null>(null);
  /** Garde synchrone : un double clic ne doit pas lancer deux envois. */
  const sendingRef = useRef(false);
  const [showPassword, setShowPassword] = useState(false);
  /** Session et profils déjà chargés pour les identifiants saisis. */
  const [loadedSession, setLoadedSession] = useState<{
    email: string;
    password: string;
    token: string;
    profiles: NuvioProfile[];
  } | null>(null);
  const [loadingProfiles, setLoadingProfiles] = useState(false);
  const profilesFetchSeqRef = useRef(0);
  const profileNameRef = useRef(profileName);
  useEffect(() => {
    profileNameRef.current = profileName;
  }, [profileName]);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const successTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const emailFieldId = useId();
  const passwordFieldId = useId();
  const profileFieldId = useId();

  // Focus initial à l'ouverture, restauration du focus à la fermeture et nettoyage du timer.
  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    (emailInputRef.current ?? closeButtonRef.current)?.focus();

    return () => {
      if (successTimeoutRef.current !== null) {
        clearTimeout(successTimeoutRef.current);
      }
      previouslyFocused?.focus();
    };
  }, []);

  // Remonte le défilement interne en haut à chaque changement d'écran.
  useEffect(() => {
    scrollContainerRef.current?.scrollTo({ top: 0 });
  }, [viewState]);

  // Fermeture au clavier (Échap, bloquée pendant l'envoi) et blocage du scroll arrière-plan.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && viewState !== "updating") onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose, viewState]);

  const currentSession =
    loadedSession && loadedSession.email === email.trim() && loadedSession.password === password
      ? loadedSession
      : null;

  // Dès qu'un email valide et un mot de passe (6+ car.) sont saisis, charge les
  // profils existants en lecture seule (`login`) pour éviter d'avoir à taper le
  // nom du profil de mémoire.
  useEffect(() => {
    if (viewState !== "form") return;
    const cleanEmail = email.trim();
    if (validateNuvioCredentials(cleanEmail, password) !== null) return;
    if (
      loadedSession &&
      loadedSession.email === cleanEmail &&
      loadedSession.password === password
    ) {
      return;
    }

    const seq = ++profilesFetchSeqRef.current;
    const timer = setTimeout(async () => {
      setLoadingProfiles(true);
      try {
        const auth = await NuvioApi.login(cleanEmail, password);
        if (profilesFetchSeqRef.current !== seq) return;
        const profiles = await NuvioApi.getProfiles(auth.token).catch(() => [] as NuvioProfile[]);
        if (profilesFetchSeqRef.current !== seq) return;

        setLoadedSession({ email: cleanEmail, password, token: auth.token, profiles });
        setErrorMessage("");

        if (profiles.length > 0) {
          const wanted = (profileNameRef.current.trim() || "FOCALE").toLowerCase();
          const matching = profiles.find((p) => p.name.trim().toLowerCase() === wanted);
          setProfileName(matching ? matching.name : profiles[0].name);
        }
      } catch {
        // Identifiants incomplets ou erronés : l'erreur complète s'affichera au
        // clic sur « Vérifier mon profil ».
      } finally {
        if (profilesFetchSeqRef.current === seq) {
          setLoadingProfiles(false);
        }
      }
    }, 650);

    return () => {
      clearTimeout(timer);
      if (profilesFetchSeqRef.current === seq) {
        profilesFetchSeqRef.current += 1;
        setLoadingProfiles(false);
      }
    };
  }, [email, password, viewState, loadedSession]);

  const selectedIds = missingAddons
    .filter((addon) => selected[addon.id])
    .map((addon) => addon.id);
  const needs = neededKeys(selectedIds);
  /** Addons cochés dont le lien de manifest reste à saisir. */
  const manifestFields = addonsNeedingManifestUrl(selectedIds);
  const effectiveDebridProvider = storedDebrid?.provider ?? debridProvider;
  const effectiveDebridKey = storedDebrid?.key ?? debridKey.trim();
  const effectiveTmdbKey = storedTmdb || tmdbKey.trim();

  /** Clés au format attendu par les générateurs de manifest. */
  const keysForBuild = {
    torboxApiKey: effectiveDebridProvider === "torbox" ? effectiveDebridKey : "",
    alldebridApiKey: effectiveDebridProvider === "alldebrid" ? effectiveDebridKey : "",
    realdebridApiKey: effectiveDebridProvider === "realdebrid" ? effectiveDebridKey : "",
    premiumizeApiKey: effectiveDebridProvider === "premiumize" ? effectiveDebridKey : "",
    tmdbApiKey: effectiveTmdbKey,
  };

  const toggleAddon = (id: string, checked: boolean) => {
    setSelected((current) => ({ ...current, [id]: checked }));
    setErrorMessage("");
  };

  /** Étape 1 : identifiants vérifiés, profil trouvé, addons déjà en place lus. */
  const handleCheck = async () => {
    const credentialsIssue = validateNuvioCredentials(email, password);
    if (credentialsIssue) {
      setErrorMessage(credentialsIssue);
      return;
    }

    const wantedName = profileName.trim() || "FOCALE";

    if (sendingRef.current) return;
    sendingRef.current = true;

    setErrorMessage("");
    setViewState("updating");

    try {
      setProgressState({
        step: "Connexion à votre compte Nuvio",
        percent: 25,
        details: "Vérification de vos identifiants auprès de l'API officielle…",
      });

      // `login` plutôt que `autoAuth` : cette fenêtre ne doit jamais créer de
      // compte par erreur quand l'email est mal saisi. Si les profils ont déjà
      // été chargés pour ces identifiants, on réutilise directement la session.
      let token = currentSession?.token ?? "";
      if (!token) {
        try {
          token = (await NuvioApi.login(email.trim(), password)).token;
        } catch (authErr) {
          throw new Error(signInErrorMessage(authErr));
        }
      }

      setProgressState({
        step: "Recherche de votre profil",
        percent: 50,
        details: `Profil visé : « ${wantedName} ».`,
      });

      const profiles = currentSession?.profiles ?? (await NuvioApi.getProfiles(token));
      if (!currentSession) {
        setLoadedSession({ email: email.trim(), password, token, profiles });
      }
      const targetProfile = findProfileByName(profiles, wantedName);
      if (!targetProfile) {
        throw new Error(profileNotFoundMessage(wantedName, profiles));
      }

      setProgressState({
        step: "Lecture des addons et des clés du profil",
        percent: 75,
        details: `Contenu actuel du profil « ${targetProfile.name} »…`,
      });

      const addons = await NuvioApi.getAddons(token, targetProfile.profile_index).catch(() => []);
      const credentials = await NuvioApi.getProviderCredentials(
        token,
        targetProfile.profile_index,
      ).catch(() => ({}));
      const { installed, missing } = splitFocaleAddons(addons);

      setTarget({
        token,
        profileIndex: targetProfile.profile_index,
        profileName: targetProfile.name,
      });
      setInstalledAddons(installed);
      setMissingAddons(missing);
      setRetiredAddons(findRetiredAddons(addons));
      setUpgradableAddons(findUpgradableAddons(addons));
      setAioUuid(aioConfigUuid(addons));
      setAioPassword("");
      setAioNotice(null);
      // Aucun addon coché d'avance : l'utilisateur choisit ce qu'il ajoute.
      setSelected(Object.fromEntries(missing.map((addon) => [addon.id, false])));
      setManifestUrls({});
      setStoredTmdb(storedTmdbKey(credentials));
      const debridFromProfile = storedDebridKey(credentials);
      setStoredDebrid(debridFromProfile);
      if (
        debridFromProfile &&
        DEBRID_PROVIDERS.some((provider) => provider.id === debridFromProfile.provider)
      ) {
        setDebridProvider(debridFromProfile.provider as DebridProviderId);
      }

      setProgressState({
        step: "Profil lu",
        percent: 100,
        details: "Choisissez les addons à ajouter.",
      });
      setViewState("addons");
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "La vérification a échoué. Réessayez dans un instant.",
      );
      setViewState("form");
    } finally {
      sendingRef.current = false;
    }
  };

  /**
   * Recharge la configuration AIO Metadata installée, y ajoute les catalogues
   * « Top 10 France » manquants, puis la réenregistre à l'identique : mêmes
   * clés, même UUID, donc même manifest déjà installé dans Nuvio.
   */
  const handleAioUpdate = async () => {
    if (!aioUuid) return;
    const secret = aioPassword.trim();
    if (secret.length < 6) {
      setAioNotice({
        ok: false,
        text: "Saisissez le mot de passe choisi à la création de votre configuration AIO Metadata (6 caractères minimum).",
      });
      return;
    }
    if (aioBusy) return;

    setAioBusy(true);
    setAioNotice(null);
    try {
      const loadRes = await fetch(`${AIO_BASE_URL}/api/config/load/${aioUuid}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: secret }),
      });
      if (!loadRes.ok) {
        setAioNotice({ ok: false, text: aioLoadErrorMessage(loadRes.status) });
        return;
      }
      const loaded = (await loadRes.json()) as { config?: AioConfig };
      if (!loaded.config) {
        setAioNotice({ ok: false, text: aioLoadErrorMessage(500) });
        return;
      }

      const templateRes = await fetch("/aiometadata-config-fr.json");
      const template = (await templateRes.json()) as { config?: { catalogs?: AioCatalog[] } };
      const templateCatalogs = template.config?.catalogs ?? [];
      const { config: merged, added } = mergeFrenchCatalogs(loaded.config, templateCatalogs);

      if (added.length === 0) {
        setAioNotice({
          ok: true,
          text: "Votre configuration expose déjà les classements France : rien à changer.",
        });
        return;
      }

      const saveRes = await fetch(`${AIO_BASE_URL}/api/config/update/${aioUuid}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config: merged, password: secret }),
      });
      if (!saveRes.ok) {
        setAioNotice({ ok: false, text: aioLoadErrorMessage(saveRes.status) });
        return;
      }

      setAioNotice({
        ok: true,
        text: `${added.length} catalogue${added.length > 1 ? "s" : ""} France ajouté${added.length > 1 ? "s" : ""}. Relancez Nuvio si les nouvelles rangées n'apparaissent pas tout de suite.`,
      });
      setAioPassword("");
    } catch {
      setAioNotice({
        ok: false,
        text: "Impossible de joindre AIO Metadata. Vérifiez votre connexion, puis réessayez.",
      });
    } finally {
      setAioBusy(false);
    }
  };

  /** Étape 2 : collections réécrites, puis addons cochés installés. */
  const handleUpdate = async () => {
    if (!target) {
      setViewState("form");
      return;
    }

    if (needs.debrid && !effectiveDebridKey) {
      setErrorMessage(
        "Renseignez la clé API de votre débrideur : elle sert à générer les addons cochés (Torrentio, Comet, UwU-FR).",
      );
      return;
    }
    if (needs.tmdb && !effectiveTmdbKey) {
      setErrorMessage(
        "Renseignez votre clé TMDB : Loostream et UwU-FR en ont besoin pour leurs catalogues français.",
      );
      return;
    }
    const addonWithoutUrl = manifestFields.find((addon) => {
      const raw = manifestUrls[addon.id]?.trim() ?? "";
      if (addon.id === "bingecat") return !/^https?:\/\//i.test(raw);
      return !buildProvidedManifestUrl(raw);
    });
    if (addonWithoutUrl) {
      setErrorMessage(
        addonWithoutUrl.id === "bingecat"
          ? `Collez le lien de manifest ${addonWithoutUrl.name} : il commence par https:// et se trouve dans votre compte ${addonWithoutUrl.name}.`
          : `Collez le lien de manifest ${addonWithoutUrl.name} : il commence par https:// et se termine par /manifest.json.`,
      );
      return;
    }
    if (selectedIds.includes("uwu-fr") && !debridUsableBy(keysForBuild, "uwu-fr")) {
      setErrorMessage(
        storedDebrid
          ? `UwU-FR n'accepte que TorBox ou AllDebrid (ce profil utilise ${storedDebrid.label}) : décochez cet addon pour continuer.`
          : "UwU-FR n'accepte que TorBox ou AllDebrid : changez de débrideur ou décochez cet addon.",
      );
      return;
    }

    if (sendingRef.current) return;
    sendingRef.current = true;

    setErrorMessage("");
    setViewState("updating");
    setSkippedNames([]);
    setUpgradedNames([]);
    setRemovedNames([]);
    setUndoState(null);

    try {
      setProgressState({
        step: "Lecture des collections à jour",
        percent: 30,
        details: `Envoi de ${stats.totalCollections} collections et ${stats.totalFolders} dossiers francophones…`,
      });
      const collRes = await fetch(COLLECTIONS_UPDATE_SOURCE);
      if (!collRes.ok) {
        throw new Error(
          "La liste des collections n'a pas pu être téléchargée depuis ce site. Rechargez la page, puis réessayez.",
        );
      }
      const collections = await collRes.json();

      setProgressState({
        step: "Remplacement des collections du profil",
        percent: 55,
        details: `Le profil « ${target.profileName} » reçoit la version à jour…`,
      });
      // Les visuels « En vedette » changent tous les quinze jours : la version
      // posée sur les affiches évite que Nuvio resserve l'ancienne depuis son
      // cache d'images.
      //
      // Les rangées personnelles de « Pour vous » viennent de Bingecat quand son
      // manifest est fourni : leur identifiant d'addon est propre au compte, donc
      // elles ne peuvent pas être écrites dans le fichier du site.
      let collectionsToPush = versionSpotlightArt(collections, spotlightArtVersion());
      const bingecatUrl = normaliseBingecatManifestUrl(manifestUrls.bingecat ?? "");
      if (bingecatUrl) {
        try {
          const manifestRes = await fetch(bingecatUrl);
          if (manifestRes.ok) {
            const manifest = (await manifestRes.json()) as BingecatManifest;
            collectionsToPush = attachBingecatRows(collectionsToPush, bingecatRows(manifest));
          }
        } catch {
          // Manifest injoignable : les collections partent sans ces rangées.
        }
      }
      await NuvioApi.pushCollections(target.token, target.profileIndex, collectionsToPush);

      let installedNow: string[] = [];
      let upgradedNow: string[] = [];
      let removedNow: string[] = [];
      const hasAddonMaintenance = retiredAddons.length > 0 || upgradableAddons.length > 0;

      if (selectedIds.length > 0 || hasAddonMaintenance) {
        setProgressState({
          step: "Mise à jour des addons",
          percent: 80,
          details:
            selectedIds.length > 0
              ? "Installation des addons cochés et nettoyage automatique du profil…"
              : "Nettoyage et mise à jour automatique des addons du profil…",
        });

        // `buildAddonsList` produit tout le pack : on ne garde que les addons
        // cochés qui manquaient. Les mises à jour automatiques (ex. Comet) et
        // retraits d'addons hors ligne (Frenchio, VF Trailer) s'ajoutent à la
        // même écriture atomique pour que le bouton « Annuler » puisse tout
        // remettre en état d'un seul coup.
        const addedCandidates =
          selectedIds.length > 0
            ? NuvioApi.buildAddonsList(keysForBuild, {
                profileName: target.profileName,
                loostream: selectedIds.includes("loostream"),
                uwuFr: selectedIds.includes("uwu-fr"),
                lumioManifestUrl: manifestUrls.lumio,
                streamFusionManifestUrl: manifestUrls.streamfusion,
                bingecatManifestUrl: manifestUrls.bingecat,
              }).filter((addon: NuvioAddonInstall) =>
                missingAddons.some(
                  (catalogueAddon) =>
                    selectedIds.includes(catalogueAddon.id) && catalogueAddon.name === addon.name,
                ),
              )
            : [];

        const upgradeCandidates = upgradableAddons.map((upgrade) => ({
          name: upgrade.name,
          url: upgrade.newUrl,
          oldUrl: upgrade.oldUrl,
        }));

        // Un manifest muet n'est pas installé, et un addon à actualiser ne
        // remplace son ancienne URL que si la nouvelle répond bien.
        const candidates = [
          ...addedCandidates.map((addon) => ({ ...addon, kind: "added" as const })),
          ...upgradeCandidates.map((addon) => ({ ...addon, kind: "upgraded" as const })),
        ];
        const preflight =
          candidates.length > 0
            ? await preflightManifests(candidates)
            : { ready: [] as typeof candidates, failed: [] };

        const readyAdded = preflight.ready.filter((addon) => addon.kind === "added");
        const readyUpgraded = preflight.ready.filter(
          (addon): addon is (typeof upgradeCandidates)[number] & { kind: "upgraded" } =>
            addon.kind === "upgraded",
        );
        const removeHosts = retiredAddons.map((addon) => addon.host);
        const removeUrls = readyUpgraded.map((addon) => addon.oldUrl);

        if (preflight.ready.length > 0 || removeHosts.length > 0) {
          const { previous } = await NuvioApi.installAddons(
            target.token,
            target.profileIndex,
            preflight.ready.map(({ name, url }) => ({ name, url })),
            { removeHosts, removeUrls },
          );
          if (previous.length > 0) {
            setUndoState({
              token: target.token,
              profileIndex: target.profileIndex,
              snapshot: {
                profileName: target.profileName,
                takenAt: new Date().toISOString(),
                addons: previous,
              },
            });
          }
          removedNow = retiredAddons.map((addon) => addon.name);
        }

        installedNow = readyAdded.map((addon) => addon.name);
        upgradedNow = readyUpgraded.map((addon) => addon.name);
        setSkippedNames(preflight.failed.map((addon) => `${addon.name} (${addon.reason})`));
      }

      setInstalledNames(installedNow);
      setUpgradedNames(upgradedNow);
      setRemovedNames(removedNow);
      setProgressState({
        step: "Profil à jour",
        percent: 100,
        details: "Collections et addons sont à jour.",
      });

      successTimeoutRef.current = setTimeout(() => setViewState("success"), 700);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "La mise à jour a échoué. Réessayez dans un instant.",
      );
      setViewState("addons");
    } finally {
      sendingRef.current = false;
    }
  };

  const handleFormEnter = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      void handleCheck();
    }
  };

  return (
    <div
      onClick={(event) => {
        if (event.target === event.currentTarget && viewState !== "updating") {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="mise-a-jour-collections-titre"
        className="max-h-[92dvh] w-full max-w-xl overflow-hidden rounded-card border border-line bg-ink-800 shadow-panel flex flex-col"
      >
        <div className="p-5 sm:p-6 border-b border-surface-border flex items-center justify-between">
          <div className="flex items-center gap-3">
            <RefreshCw className="h-6 w-6 text-gold-400" strokeWidth={1.6} />
            <div>
              <h3
                id="mise-a-jour-collections-titre"
                className="display text-xl text-mist-100 sm:text-2xl"
              >
                Mettre à jour mes collections et addons
              </h3>
              <p className="text-xs text-mist-400">
                Profil déjà configuré · collections et addons du pack
              </p>
            </div>
          </div>
          {viewState !== "updating" && (
            <button
              ref={closeButtonRef}
              onClick={onClose}
              className="flex h-11 w-11 items-center justify-center rounded-xl text-mist-400 hover:text-mist-100 hover:bg-surface-hover focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-gold-400/70 transition-colors"
              aria-label="Fermer la mise à jour des collections et addons"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <div ref={scrollContainerRef} className="p-5 sm:p-7 overflow-y-auto flex-1 space-y-6">
          {viewState === "form" && (
            <div className="space-y-6 animate-in fade-in">
              {errorMessage && (
                <div className="p-3.5 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 text-xs flex items-start gap-2 leading-relaxed">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <p className="text-sm leading-relaxed text-mist-300">
                Vous avez déjà configuré votre profil avec Focale ? Saisissez vos
                identifiants Nuvio puis choisissez le profil à actualiser : ses{" "}
                {stats.totalCollections} collections francophones sont remplacées
                par celles du site, et les addons du pack sont mis au propre.
              </p>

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
                    name="focale-nuvio-email"
                    autoComplete="username"
                    spellCheck={false}
                    placeholder="votre-email@exemple.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    onKeyDown={handleFormEnter}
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
                  <div className="relative">
                    <input
                      id={passwordFieldId}
                      type={showPassword ? "text" : "password"}
                      required
                      name="focale-nuvio-password"
                      autoComplete="current-password"
                      placeholder="Votre mot de passe"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      onKeyDown={handleFormEnter}
                      className="w-full pl-3.5 pr-11 py-2.5 rounded-xl bg-surface border border-surface-border text-mist-100 text-sm focus:border-gold-500 focus:outline-hidden"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((current) => !current)}
                      aria-label={
                        showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"
                      }
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-lg text-mist-400 hover:text-mist-100 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-gold-400/70"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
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

              {!loadingProfiles && currentSession && currentSession.profiles.length > 0 && (
                <p className="flex items-start gap-2 text-xs text-sage-400 leading-relaxed">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>
                    Compte Nuvio connecté : {currentSession.profiles.length} profil
                    {currentSession.profiles.length > 1 ? "s" : ""} trouvé
                    {currentSession.profiles.length > 1 ? "s" : ""}. Sélectionnez celui à
                    mettre à jour ci-dessous.
                  </span>
                </p>
              )}

              {currentSession && currentSession.profiles.length > 0 ? (
                <div className="p-4 rounded-2xl bg-surface-elevated/70 border border-surface-border/50 space-y-3">
                  <div>
                    <span className="text-sm font-bold text-mist-100 flex items-center gap-2">
                      <UserPlus className="w-4 h-4 text-gold-400" />
                      <span>Profil à mettre à jour</span>
                    </span>
                    <p className="text-xs text-mist-400 mt-1 leading-relaxed">
                      Aucun profil n&apos;est créé ici : choisissez l&apos;un des profils de
                      votre compte.
                    </p>
                  </div>

                  <div
                    role="radiogroup"
                    aria-label="Choix du profil Nuvio à mettre à jour"
                    className="grid grid-cols-1 sm:grid-cols-2 gap-2"
                  >
                    {currentSession.profiles.map((profile) => {
                      const isSelected =
                        profileName.trim().toLowerCase() === profile.name.trim().toLowerCase();
                      return (
                        <button
                          key={profile.profile_index}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          onClick={() => {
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
                            <span className="text-sm font-semibold truncate">{profile.name}</span>
                          </span>
                          {isSelected && (
                            <CheckCircle2 className="w-4 h-4 text-gold-400 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label
                    htmlFor={profileFieldId}
                    className="text-xs font-bold text-mist-100 flex items-center gap-1.5"
                  >
                    <UserPlus className="w-3.5 h-3.5 text-gold-400" />
                    <span>Nom du profil à mettre à jour</span>
                  </label>
                  <input
                    id={profileFieldId}
                    type="text"
                    required
                    name="focale-nuvio-profile"
                    autoComplete="off"
                    spellCheck={false}
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    onKeyDown={handleFormEnter}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-surface border border-surface-border text-mist-100 text-sm focus:border-gold-500 focus:outline-hidden"
                  />
                  <p className="text-xs text-mist-400 leading-relaxed">
                    Vos profils s&apos;affichent automatiquement dès que vos identifiants sont
                    saisis. Par défaut : « FOCALE ». Aucun profil n&apos;est créé ici.
                  </p>
                </div>
              )}

              <div className="bg-gold-950/25 border border-gold-500/30 rounded-2xl p-4 flex items-start gap-3">
                <Lock className="w-4 h-4 text-sage-400 shrink-0 mt-0.5" />
                <div className="text-xs text-mist-300 leading-relaxed">
                  <strong className="text-mist-100 block mb-0.5">
                    Rien à réinstaller dans Nuvio
                  </strong>
                  Votre lien de manifest est lié au profil, pas à son contenu : la
                  nouvelle version des collections apparaît à la prochaine
                  synchronisation de l&apos;application. Vos identifiants partent
                  uniquement vers l&apos;API officielle{" "}
                  <code className="text-gold-300">api.nuvio.tv</code> et ne sont pas
                  conservés ici.
                </div>
              </div>

              <button
                type="button"
                onClick={handleCheck}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-gold-400 py-3.5 text-sm font-semibold text-ink transition-colors hover:bg-gold-300"
              >
                <Sparkles className="w-4 h-4" />
                <span>Vérifier mon profil</span>
              </button>
            </div>
          )}

          {viewState === "addons" && (
            <div className="space-y-6 animate-in fade-in">
              {errorMessage && (
                <div className="p-3.5 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 text-xs flex items-start gap-2 leading-relaxed">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div>
                <h4 className="display text-2xl text-mist-100">
                  Addons du profil « {target?.profileName} »
                </h4>
                <p className="mt-1.5 text-xs leading-relaxed text-mist-400">
                  Les collections sont remplacées par celles du site. Aucun addon
                  n&apos;est coché d&apos;avance : cochez ceux que vous voulez
                  ajouter. Les addons hors ligne ou obsolètes du pack sont mis au
                  propre automatiquement, sans toucher à vos autres addons.
                </p>
              </div>

              {(retiredAddons.length > 0 || upgradableAddons.length > 0) && (
                <div className="rounded-2xl border border-gold-500/35 bg-gold-500/5 p-4 space-y-2.5">
                  <span className="text-xs font-bold text-mist-100 flex items-center gap-2">
                    <RefreshCw className="w-3.5 h-3.5 text-gold-400 shrink-0" />
                    <span>Nettoyage et mises à jour automatiques</span>
                  </span>
                  <ul className="space-y-1.5 text-[11px] leading-relaxed text-mist-300">
                    {retiredAddons.map((addon) => (
                      <li key={addon.id}>
                        • <strong className="text-mist-100">Retrait de {addon.name}</strong> :{" "}
                        {addon.reason}.
                      </li>
                    ))}
                    {upgradableAddons.map((addon) => (
                      <li key={addon.oldUrl}>
                        • <strong className="text-mist-100">Mise à jour de {addon.name}</strong> :{" "}
                        {addon.reason} (vos clés sont conservées).
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {installedAddons.length > 0 && (
                <div className="rounded-2xl border border-surface-border/50 bg-surface-elevated/60 p-4 space-y-2">
                  <span className="text-xs font-bold text-mist-100">
                    Déjà installés sur ce profil
                  </span>
                  <ul className="space-y-1">
                    {installedAddons.map((addon) => (
                      <li
                        key={addon.id}
                        className="flex items-center gap-2 text-xs text-mist-400"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-sage-400" />
                        <span className="text-mist-300">{addon.name}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {aioUuid && (
                <div className="rounded-2xl border border-gold-500/30 bg-surface-elevated/60 p-4 space-y-3">
                  <div className="flex items-start gap-2">
                    <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-gold-400" />
                    <div className="space-y-1">
                      <span className="text-xs font-bold text-mist-100">
                        Classements France des services de streaming
                      </span>
                      <p className="text-[11px] leading-relaxed text-mist-400">
                        Les rangées « Top 10 France » passent par votre configuration
                        AIO Metadata. Celle d&apos;un profil configuré avant le
                        18 octobre 2026 ne contient pas ces catalogues : saisissez son
                        mot de passe pour les y ajouter. Vos clés, votre UUID et le
                        manifest installé dans Nuvio ne changent pas.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="password"
                      name="focale-aio-password"
                      autoComplete="off"
                      value={aioPassword}
                      onChange={(event) => {
                        setAioPassword(event.target.value);
                        setAioNotice(null);
                      }}
                      placeholder="Mot de passe AIO Metadata"
                      aria-label="Mot de passe de votre configuration AIO Metadata"
                      disabled={aioBusy}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface border border-surface-border text-mist-100 text-sm focus:border-gold-500 focus:outline-hidden disabled:opacity-60"
                    />
                    <button
                      type="button"
                      onClick={handleAioUpdate}
                      disabled={aioBusy}
                      className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-gold-500/40 px-3.5 py-2.5 text-xs font-semibold text-gold-300 transition-colors hover:bg-gold-500/10 disabled:opacity-60"
                    >
                      {aioBusy ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <RefreshCw className="w-4 h-4" />
                      )}
                      <span>{aioBusy ? "Mise à jour…" : "Mettre à jour ma configuration"}</span>
                    </button>
                  </div>
                  {aioNotice && (
                    <p
                      role={aioNotice.ok ? "status" : "alert"}
                      className={`text-[11px] leading-relaxed ${aioNotice.ok ? "text-sage-300" : "text-red-300"}`}
                    >
                      {aioNotice.text}
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-3">
                <span className="text-xs font-bold text-mist-100">
                  {missingAddons.length > 0
                    ? `À ajouter (${missingAddons.length} disponible${missingAddons.length > 1 ? "s" : ""})`
                    : "Aucun addon à ajouter"}
                </span>

                {missingAddons.length === 0 ? (
                  <p className="rounded-xl border border-surface-border/50 bg-surface/50 px-3.5 py-3 text-[11px] leading-relaxed text-mist-400">
                    {retiredAddons.length > 0 || upgradableAddons.length > 0
                      ? "Tous les addons du pack sont déjà installés. La mise à jour actualisera les collections et appliquera le nettoyage ci-dessus."
                      : "Tous les addons du pack sont déjà installés sur ce profil. La mise à jour se limitera aux collections."}
                  </p>
                ) : (
                  missingAddons.map((addon) => (
                    <label
                      key={addon.id}
                      className="flex items-start gap-3 rounded-xl border border-surface-border/60 bg-surface/60 px-3.5 py-3 transition-colors hover:border-gold-500/40 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(selected[addon.id])}
                        onChange={(event) => toggleAddon(addon.id, event.target.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-gold-400 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-gold-400/70"
                      />
                      <span className="space-y-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-mist-100">{addon.name}</span>
                          {addon.needs.debrid && (
                            <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-gold-300 bg-gold-500/10 border border-gold-500/30 rounded-full px-2 py-0.5">
                              Clé débrideur
                            </span>
                          )}
                          {addon.needs.tmdb && (
                            <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-gold-300 bg-gold-500/10 border border-gold-500/30 rounded-full px-2 py-0.5">
                              Clé TMDB
                            </span>
                          )}
                          {addon.needs.manifestUrl && (
                            <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-gold-300 bg-gold-500/10 border border-gold-500/30 rounded-full px-2 py-0.5">
                              Votre lien
                            </span>
                          )}
                        </span>
                        <span className="block text-[11px] leading-relaxed text-mist-400">
                          {addon.description}
                        </span>
                      </span>
                    </label>
                  ))
                )}
              </div>

              {manifestFields.map((addon) => (
                <div
                  key={addon.id}
                  className="rounded-2xl border border-surface-border/50 bg-surface-elevated/60 p-4 space-y-3"
                >
                  <span className="text-xs font-bold text-mist-100">{addon.manifestLabel}</span>
                  <input
                    type="text"
                    name={`focale-manifest-${addon.id}`}
                    autoComplete="off"
                    spellCheck={false}
                    inputMode="url"
                    value={manifestUrls[addon.id] ?? ""}
                    onChange={(e) =>
                      setManifestUrls((current) => ({ ...current, [addon.id]: e.target.value }))
                    }
                    placeholder="https://…/manifest.json"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-surface border border-surface-border text-mist-100 text-sm focus:border-gold-500 focus:outline-hidden"
                  />
                  <p className="text-[11px] leading-relaxed text-mist-400">{addon.manifestHint}</p>
                  {addon.manifestLink && (
                    <a
                      href={addon.manifestLink.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-sage-300 hover:text-sage-200 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-sage-400/70"
                    >
                      <span>{addon.manifestLink.label}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              ))}

              {needs.debrid && (
                <div className="rounded-2xl border border-surface-border/50 bg-surface-elevated/60 p-4 space-y-3">
                  <span className="text-xs font-bold text-mist-100">Clé du débrideur</span>
                  {storedDebrid ? (
                    <p className="flex items-start gap-2 text-[11px] leading-relaxed text-sage-300">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>
                        Clé {storedDebrid.label} déjà enregistrée dans ce profil :
                        elle est réutilisée pour les addons compatibles cochés,
                        rien à ressaisir.
                      </span>
                    </p>
                  ) : (
                    <>
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-mist-100">Débrideur</label>
                        <select
                          value={debridProvider}
                          onChange={(e) => setDebridProvider(e.target.value as DebridProviderId)}
                          className="w-full rounded-xl border border-surface-border bg-surface px-3.5 py-2.5 text-sm text-mist-100 focus:border-gold-500 focus:outline-hidden"
                        >
                          {DEBRID_PROVIDERS.map((provider) => (
                            <option key={provider.id} value={provider.id}>
                              {provider.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-mist-100">
                          Clé API du débrideur
                        </label>
                        <input
                          type="password"
                          name="focale-debrid-key"
                          autoComplete="new-password"
                          spellCheck={false}
                          value={debridKey}
                          onChange={(e) => setDebridKey(e.target.value)}
                          placeholder="Collez votre clé API…"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-surface border border-surface-border text-mist-100 text-sm focus:border-gold-500 focus:outline-hidden"
                        />
                        <p className="text-[11px] leading-relaxed text-mist-400">
                          {debridProvider === "torbox" || debridProvider === "alldebrid"
                            ? "Une seule clé suffit : la même valeur alimente Torrentio, Comet et UwU-FR."
                            : "Une seule clé suffit : la même valeur alimente Torrentio et Comet (UwU-FR n'accepte que TorBox ou AllDebrid)."}
                        </p>
                      </div>
                    </>
                  )}
                </div>
              )}

              {needs.tmdb && (
                <div className="rounded-2xl border border-surface-border/50 bg-surface-elevated/60 p-4 space-y-3">
                  <span className="text-xs font-bold text-mist-100">Clé TMDB</span>
                  {storedTmdb ? (
                    <p className="flex items-start gap-2 text-[11px] leading-relaxed text-sage-300">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>
                        Clé TMDB déjà enregistrée dans ce profil : elle est
                        réutilisée pour tous les addons cochés, rien à ressaisir.
                      </span>
                    </p>
                  ) : (
                    <>
                      <input
                        type="password"
                        name="focale-tmdb-key"
                        autoComplete="new-password"
                        spellCheck={false}
                        value={tmdbKey}
                        onChange={(e) => setTmdbKey(e.target.value)}
                        placeholder="Collez votre clé API TMDB…"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-surface border border-surface-border text-mist-100 text-sm focus:border-gold-500 focus:outline-hidden"
                      />
                      <p className="text-[11px] leading-relaxed text-mist-400">
                        Elle sert à Loostream et UwU-FR : une seule fois pour les
                        deux.
                      </p>
                    </>
                  )}
                </div>
              )}

              <div className="rounded-2xl border border-surface-border/50 bg-surface/50 p-4 flex items-start gap-3">
                <Info className="w-4 h-4 shrink-0 text-mist-400 mt-0.5" />
                <div className="text-[11px] leading-relaxed text-mist-400">
                  <strong className="text-mist-300 block mb-0.5">
                    Un addon ne se réinstalle pas d&apos;ici
                  </strong>
                  {ASSISTANT_ONLY_ADDONS.map((addon) => (
                    <span key={addon.name} className="block">
                      {addon.name} : {addon.reason}
                    </span>
                  ))}{" "}
                  Passez par « Configurer mon Nuvio » s&apos;il lui manque.
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-surface-border/60">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMessage("");
                    setViewState("form");
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-mist-300 border border-surface-border glass-panel hover:bg-surface-hover transition-colors"
                >
                  <span>Identifiants</span>
                </button>
                <button
                  type="button"
                  onClick={handleUpdate}
                  className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-gold-400 py-3.5 text-sm font-semibold text-ink transition-colors hover:bg-gold-300"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>
                    Mettre à jour les collections
                    {selectedIds.length > 0
                      ? ` et installer ${selectedIds.length} addon${selectedIds.length > 1 ? "s" : ""}`
                      : retiredAddons.length > 0 || upgradableAddons.length > 0
                        ? " et actualiser les addons"
                        : ""}
                  </span>
                </button>
              </div>
            </div>
          )}

          {viewState === "updating" && (
            <div className="py-12 text-center space-y-6 animate-in fade-in">
              <div className="w-16 h-16 rounded-2xl bg-gold-600/20 border border-gold-500/40 flex items-center justify-center mx-auto shadow-glow text-gold-400 animate-pulse">
                <Loader2 className="w-8 h-8 animate-spin" />
              </div>

              <div>
                <h4 className="display text-2xl text-mist-100">{progressState.step}</h4>
                <p className="text-xs text-mist-400 mt-1.5">{progressState.details}</p>
              </div>

              <div className="max-w-md mx-auto w-full bg-surface-elevated h-3 rounded-full overflow-hidden border border-surface-border p-[1px]">
                <div
                  className="h-full rounded-full bg-gold-400 transition-all duration-500"
                  style={{ width: `${progressState.percent}%` }}
                />
              </div>

              <div className="text-xs text-mist-500">
                Échange avec Nuvio en cours. Laissez cette fenêtre ouverte quelques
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
                <h4 className="display text-3xl text-mist-100">Profil mis à jour</h4>
                <p className="text-sm text-mist-300 mt-2 max-w-md mx-auto leading-relaxed">
                  Le profil{" "}
                  <strong className="text-sage-400">{target?.profileName}</strong>{" "}
                  contient la version à jour des {stats.totalCollections} collections
                  francophones et de leurs {stats.totalFolders} dossiers
                  {installedNames.length > 0
                    ? `, plus ${installedNames.length} addon${installedNames.length > 1 ? "s" : ""} : ${installedNames.join(", ")}`
                    : ""}
                  {upgradedNames.length > 0
                    ? ` ; mis à jour : ${upgradedNames.join(", ")}`
                    : ""}
                  {removedNames.length > 0
                    ? ` ; retirés : ${removedNames.join(", ")}`
                    : ""}
                  {installedNames.length === 0 &&
                  upgradedNames.length === 0 &&
                  removedNames.length === 0
                    ? ", sans changement d'addon : le pack était déjà à jour."
                    : "."}
                </p>
                {skippedNames.length > 0 && (
                  <p className="text-xs text-mist-400 mt-2 max-w-md mx-auto leading-relaxed">
                    Non installé, manifest indisponible :{" "}
                    {skippedNames.join(", ")}. Recochez l&apos;addon et relancez
                    la mise à jour quand il sera de nouveau en ligne.
                  </p>
                )}
              </div>

              <div className="p-4 rounded-2xl bg-surface-elevated/80 border border-surface-border text-xs text-mist-300 text-left space-y-2.5 max-w-md mx-auto">
                <span className="font-bold text-mist-100 flex items-center gap-1.5">
                  <RefreshCw className="w-4 h-4 text-gold-400" />
                  <span>Ce qui change dans Nuvio :</span>
                </span>
                <ul className="list-disc list-inside space-y-1.5 text-mist-400">
                  <li>
                    Les collections du profil affichent la nouvelle version à sa
                    prochaine synchronisation. Rien à réinstaller, votre lien de
                    manifest reste le même.
                  </li>
                  <li>
                    Les réglages du profil et vos autres addons personnels sont
                    conservés. Les changements d&apos;addons apparaissent dans
                    Nuvio à sa prochaine synchronisation.
                  </li>
                  <li>
                    Cette fenêtre reste ouverte depuis la page d&apos;accueil : vous
                    pouvez la relancer à tout moment.
                  </li>
                </ul>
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

              <button
                type="button"
                onClick={onClose}
                className="px-8 py-3 rounded-xl font-bold text-mist-100 bg-gold-600 hover:bg-gold-500 shadow-glow transition-all"
              >
                Fermer
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
