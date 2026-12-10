"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Info,
  Loader2,
  Lock,
  Mail,
  Pencil,
  RefreshCw,
  Sparkles,
  UserPlus,
  X,
} from "lucide-react";
import { getStats } from "@/lib/nuvio-data";
import {
  NuvioApi,
  validateNuvioCredentials,
  type NuvioAddonInstall,
} from "@/lib/nuvio-api";
import {
  buildLumioUrl,
  buildProvidedManifestUrl,
  buildStreamFusionUrl,
  debridUsableBy,
} from "@/lib/manifest-urls";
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
import { checkAlldebridKey, checkPremiumizeKey } from "@/lib/debrid-key-test";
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
  findInstalledAddonRow,
  findRetiredAddons,
  findUpgradableAddons,
  type FocaleAddon,
  type InstalledAddon,
  neededKeys,
  resolveBingecatUrlForUpdate,
  type RetiredAddon,
  splitFocaleAddons,
  storedDebridKey,
  storedTmdbKey,
} from "@/lib/focale-addons";
import type { AddonsSnapshot } from "@/lib/addons-backup";
import { AddonsUndoPanel } from "@/components/AddonsUndoPanel";
import {
  DebridKeyTest,
  formatFrenchList,
  ManifestVerifyControl,
  PasswordInput,
  useNuvioProfilesLoader,
} from "@/components/nuvio-modal-shared";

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

function resolveManifestUrlForAddon(addonId: string, raw: string): string {
  if (addonId === "bingecat") return normaliseBingecatManifestUrl(raw);
  if (addonId === "lumio") return buildLumioUrl(raw);
  if (addonId === "streamfusion") return buildStreamFusionUrl(raw);
  return buildProvidedManifestUrl(raw);
}

function invalidManifestMessageForAddon(addon: FocaleAddon): string {
  return addon.id === "bingecat"
    ? `Collez le lien de manifest ${addon.name} : il commence par https:// et se trouve dans votre compte ${addon.name}.`
    : `Collez le lien de manifest ${addon.name} : il commence par https:// et se termine par /manifest.json.`;
}

/**
 * Fenêtre de mise à jour d'un profil Nuvio déjà configuré : les rubriques du
 * profil sont remplacées par celles du site, les addons obsolètes ou à actualiser
 * sont traités automatiquement, les liens personnels (Lumio, StreamFusion,
 * Bingecat) peuvent être remplacés sur place, et les addons manquants du pack
 * sont proposés sans rien cocher d'avance.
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
    details: "Préparation de l'écran d'accueil…",
  });

  /** Profil visé, une fois les identifiants vérifiés. */
  const [target, setTarget] = useState<UpdateTarget | null>(null);
  const [rawInstalledAddons, setRawInstalledAddons] = useState<InstalledAddon[]>([]);
  const [installedAddons, setInstalledAddons] = useState<FocaleAddon[]>([]);
  const [missingAddons, setMissingAddons] = useState<FocaleAddon[]>([]);
  const [retiredAddons, setRetiredAddons] = useState<RetiredAddon[]>([]);
  const [upgradableAddons, setUpgradableAddons] = useState<AddonUpgrade[]>([]);
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  /** Liens de manifest saisis pour ajouter Lumio, StreamFusion ou Bingecat. */
  const [manifestUrls, setManifestUrls] = useState<Record<string, string>>({});
  /** Remplacement d'un lien déjà installé (Lumio, StreamFusion ou Bingecat). */
  const [replacingAddon, setReplacingAddon] = useState<Record<string, boolean>>({});
  const [replaceUrls, setReplaceUrls] = useState<Record<string, string>>({});
  /** Réappliquer les réglages français (optionnel, décoché par défaut). */
  const [reapplyFrenchDefaults, setReapplyFrenchDefaults] = useState(false);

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
  const [reappliedDefaults, setReappliedDefaults] = useState(false);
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
  const debridProviderId = useId();
  const debridKeyId = useId();
  const tmdbKeyId = useId();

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

  const { currentSession, loadingProfiles, setLoadedSession } = useNuvioProfilesLoader({
    active: viewState === "form",
    email,
    password,
    onLoaded: (session) => {
      setErrorMessage("");
      if (session.profiles.length > 0) {
        const wanted = (profileNameRef.current.trim() || "FOCALE").toLowerCase();
        const matching = session.profiles.find((p) => p.name.trim().toLowerCase() === wanted);
        setProfileName(matching ? matching.name : session.profiles[0].name);
      }
    },
  });

  const selectedIds = missingAddons
    .filter((addon) => selected[addon.id])
    .map((addon) => addon.id);
  const replacedAddons = installedAddons.filter(
    (addon) => addon.needs.manifestUrl && replacingAddon[addon.id] && (replaceUrls[addon.id]?.trim() ?? ""),
  );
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
      let userId = currentSession?.userId ?? "";
      if (!token) {
        try {
          const auth = await NuvioApi.login(email.trim(), password);
          token = auth.token;
          userId = auth.userId;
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
        setLoadedSession({ email: email.trim(), password, token, userId, profiles });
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
      setRawInstalledAddons(addons);
      setInstalledAddons(installed);
      setMissingAddons(missing);
      setRetiredAddons(findRetiredAddons(addons));
      setUpgradableAddons(findUpgradableAddons(addons));
      setAioUuid(aioConfigUuid(addons));
      setAioPassword("");
      setAioNotice(null);
      setSelected(Object.fromEntries(missing.map((addon) => [addon.id, false])));
      setManifestUrls({});
      setReplacingAddon({});
      setReplaceUrls({});
      setReapplyFrenchDefaults(false);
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
        details: "Vérifiez les options puis lancez la mise à jour.",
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
      if (!templateRes.ok) {
        setAioNotice({ ok: false, text: aioLoadErrorMessage(500) });
        return;
      }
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

  /** Étape 2 : rubriques réécrites, addons cochés/remplacés/actualisés installés. */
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

    const addonWithoutUrl = manifestFields.find(
      (addon) => !resolveManifestUrlForAddon(addon.id, manifestUrls[addon.id] ?? ""),
    );
    if (addonWithoutUrl) {
      setErrorMessage(invalidManifestMessageForAddon(addonWithoutUrl));
      return;
    }

    const invalidReplacement = replacedAddons.find(
      (addon) => !resolveManifestUrlForAddon(addon.id, replaceUrls[addon.id] ?? ""),
    );
    if (invalidReplacement) {
      setErrorMessage(invalidManifestMessageForAddon(invalidReplacement));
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
    setReappliedDefaults(false);
    setUndoState(null);

    try {
      setProgressState({
        step: "Lecture de l'écran d'accueil à jour",
        percent: 25,
        details: `Préparation des ${stats.totalCollections} catégories et ${stats.totalFolders} rubriques…`,
      });
      const collRes = await fetch(COLLECTIONS_UPDATE_SOURCE);
      if (!collRes.ok) {
        throw new Error(
          "La liste des rubriques n'a pas pu être téléchargée depuis ce site. Rechargez la page, puis réessayez.",
        );
      }
      const collections = await collRes.json();

      setProgressState({
        step: "Actualisation de votre écran d'accueil",
        percent: 50,
        details: `Le profil « ${target.profileName} » reçoit la version à jour…`,
      });

      // Conserve automatiquement le dossier « Pour vous » si Bingecat est déjà
      // installé sur ce profil, ou utilise le nouveau lien saisi/remplacé.
      let collectionsToPush = versionSpotlightArt(collections, spotlightArtVersion());
      const bingecatUrl = resolveBingecatUrlForUpdate(
        replaceUrls.bingecat || manifestUrls.bingecat || "",
        rawInstalledAddons,
      );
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
      const hasAddonMaintenance =
        retiredAddons.length > 0 || upgradableAddons.length > 0 || replacedAddons.length > 0;

      if (selectedIds.length > 0 || hasAddonMaintenance) {
        setProgressState({
          step: "Mise à jour des addons",
          percent: 72,
          details:
            selectedIds.length > 0 || replacedAddons.length > 0
              ? "Vérification et installation des addons sélectionnés, plus nettoyage automatique…"
              : "Nettoyage et mise à jour automatique des addons du profil…",
        });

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

        const upgradeCandidates = [
          ...upgradableAddons.map((upgrade) => ({
            name: upgrade.name,
            url: upgrade.newUrl,
            oldUrl: upgrade.oldUrl,
          })),
          ...replacedAddons.flatMap((addon) => {
            const existingRow = findInstalledAddonRow(addon, rawInstalledAddons);
            const nextUrl = resolveManifestUrlForAddon(addon.id, replaceUrls[addon.id] ?? "");
            if (!nextUrl) return [];
            return [
              {
                name: addon.name,
                url: nextUrl,
                oldUrl: existingRow?.url ?? "",
              },
            ];
          }),
        ];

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
        const removeUrls = readyUpgraded.map((addon) => addon.oldUrl).filter(Boolean);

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

      // Dépose dans le profil toute nouvelle clé TMDB ou débrideur saisie ici
      // (utile pour Nuvio Desktop et TorBox Cloud).
      const newlyProvidedCreds = {
        tmdbApiKey: !storedTmdb && tmdbKey.trim() ? tmdbKey.trim() : undefined,
        torboxApiKey:
          !storedDebrid && debridProvider === "torbox" && debridKey.trim()
            ? debridKey.trim()
            : undefined,
        realdebridApiKey:
          !storedDebrid && debridProvider === "realdebrid" && debridKey.trim()
            ? debridKey.trim()
            : undefined,
        premiumizeApiKey:
          !storedDebrid && debridProvider === "premiumize" && debridKey.trim()
            ? debridKey.trim()
            : undefined,
      };
      if (Object.values(newlyProvidedCreds).some(Boolean)) {
        await NuvioApi.seedProviderCredentials(
          target.token,
          target.profileIndex,
          newlyProvidedCreds,
        ).catch(() => null);
      }

      if (reapplyFrenchDefaults) {
        setProgressState({
          step: "Réglages français du profil",
          percent: 90,
          details: "Audio VF, sous-titres forcés, métadonnées TMDB FR et notes MDBList…",
        });
        await NuvioApi.applyProfileDefaults(target.token, target.profileIndex);
        setReappliedDefaults(true);
      }

      setInstalledNames(installedNow);
      setUpgradedNames(upgradedNow);
      setRemovedNames(removedNow);
      setProgressState({
        step: "Profil à jour",
        percent: 100,
        details: "Écran d'accueil et addons sont à jour.",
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

  const actionButtonLabel = (() => {
    const parts: string[] = [];
    if (selectedIds.length > 0) {
      parts.push(`installer ${selectedIds.length} addon${selectedIds.length > 1 ? "s" : ""}`);
    }
    if (replacedAddons.length > 0) {
      parts.push(`remplacer ${replacedAddons.length} lien${replacedAddons.length > 1 ? "s" : ""}`);
    } else if (retiredAddons.length > 0 || upgradableAddons.length > 0) {
      parts.push("actualiser les addons");
    }
    if (reapplyFrenchDefaults) {
      parts.push("réappliquer les réglages FR");
    }
    return parts.length > 0
      ? `Mettre à jour l'accueil et ${formatFrenchList(parts)}`
      : "Mettre à jour mon écran d'accueil";
  })();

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
                Mettre à jour mon profil Nuvio
              </h3>
              <p className="text-xs text-mist-400">
                Profil déjà configuré · rubriques, liens personnels et nettoyage auto
              </p>
            </div>
          </div>
          {viewState !== "updating" && (
            <button
              ref={closeButtonRef}
              onClick={onClose}
              className="flex h-11 w-11 items-center justify-center rounded-xl text-mist-400 hover:text-mist-100 hover:bg-surface-hover focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-gold-400/70 transition-colors"
              aria-label="Fermer la mise à jour du profil"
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
                Vous avez déjà configuré votre profil avec Focale ? Connectez votre compte Nuvio
                puis choisissez le profil à actualiser : ses{" "}
                {stats.totalCollections} catégories ({stats.totalFolders} rubriques) sont mises à
                jour, vos addons obsolètes sont nettoyés, et vous pouvez remplacer un lien Lumio,
                StreamFusion ou Bingecat sans rien ressaisir d&apos;autre.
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
                  <PasswordInput
                    id={passwordFieldId}
                    required
                    name="focale-nuvio-password"
                    autoComplete="current-password"
                    placeholder="Votre mot de passe"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyDown={handleFormEnter}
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

              {!loadingProfiles && currentSession && currentSession.profiles.length > 0 && (
                <p className="flex items-start gap-2 text-xs text-sage-400 leading-relaxed">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>
                    Compte Nuvio connecté : {currentSession.profiles.length} profil
                    {currentSession.profiles.length > 1 ? "s" : ""} trouvé
                    {currentSession.profiles.length > 1 ? "s" : ""}. Sélectionnez celui à mettre à
                    jour ci-dessous.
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
                      Aucun profil n&apos;est créé ici : choisissez l&apos;un des profils de votre
                      compte.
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
                  Vos clés déjà enregistrées et vos autres addons personnels sont conservés. Vos
                  identifiants partent uniquement vers l&apos;API officielle{" "}
                  <code className="text-gold-300">api.nuvio.tv</code> et ne sont pas conservés ici.
                </div>
              </div>

              <button
                type="button"
                onClick={handleCheck}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-gold-400 py-3.5 text-sm font-semibold text-ink transition-colors hover:bg-gold-300"
              >
                <Sparkles className="w-4 h-4" />
                <span>Inspecter mon profil</span>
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
                  Profil « {target?.profileName} »
                </h4>
                <p className="mt-1.5 text-xs leading-relaxed text-mist-400">
                  Votre écran d&apos;accueil ({stats.totalCollections} catégories,{" "}
                  {stats.totalFolders} rubriques) sera actualisé. Vos clés existantes et votre
                  dossier Bingecat « Pour vous » sont conservés automatiquement.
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
                <div className="rounded-2xl border border-surface-border/50 bg-surface-elevated/60 p-4 space-y-3">
                  <span className="text-xs font-bold text-mist-100 block">
                    Déjà installés sur ce profil ({installedAddons.length})
                  </span>
                  <ul className="space-y-2">
                    {installedAddons.map((addon) => {
                      const canReplace = Boolean(addon.needs.manifestUrl);
                      const isReplacing = Boolean(replacingAddon[addon.id]);
                      return (
                        <li key={addon.id} className="space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="flex items-center gap-2 text-mist-300">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-sage-400" />
                              <span>{addon.name}</span>
                            </span>
                            {canReplace && (
                              <button
                                type="button"
                                onClick={() => {
                                  setReplacingAddon((current) => ({
                                    ...current,
                                    [addon.id]: !current[addon.id],
                                  }));
                                  setErrorMessage("");
                                }}
                                className="inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-gold-300 hover:bg-gold-500/10 hover:text-gold-200 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-gold-400/70"
                              >
                                <Pencil className="w-3 h-3" />
                                <span>{isReplacing ? "Annuler" : "Remplacer le lien"}</span>
                              </button>
                            )}
                          </div>
                          {canReplace && isReplacing && (
                            <div className="ml-5 rounded-xl border border-gold-500/30 bg-surface/80 p-3 space-y-2.5">
                              <input
                                type="text"
                                name={`focale-replace-${addon.id}`}
                                autoComplete="off"
                                spellCheck={false}
                                inputMode="url"
                                value={replaceUrls[addon.id] ?? ""}
                                onChange={(e) =>
                                  setReplaceUrls((current) => ({
                                    ...current,
                                    [addon.id]: e.target.value,
                                  }))
                                }
                                placeholder="https://…/manifest.json"
                                aria-label={`Nouveau lien de manifest ${addon.name}`}
                                className="w-full px-3 py-2 rounded-lg bg-ink-900 border border-surface-border text-mist-100 text-xs focus:border-gold-500 focus:outline-hidden"
                              />
                              {addon.manifestHint && (
                                <p className="text-[11px] leading-relaxed text-mist-400">
                                  {addon.manifestHint}
                                </p>
                              )}
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                {addon.manifestLink && (
                                  <a
                                    href={addon.manifestLink.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-sage-300 hover:text-sage-200"
                                  >
                                    <span>{addon.manifestLink.label}</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                )}
                              </div>
                              <ManifestVerifyControl
                                name={addon.name}
                                rawUrl={replaceUrls[addon.id] ?? ""}
                                resolveUrl={(raw) => resolveManifestUrlForAddon(addon.id, raw)}
                                invalidMessage={invalidManifestMessageForAddon(addon)}
                              />
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {aioUuid && (
                <div className="rounded-2xl border border-gold-500/30 bg-surface-elevated/60 p-4 space-y-3">
                  <div className="flex items-start gap-2">
                    <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-gold-400" />
                    <div className="space-y-1">
                      <span className="text-xs font-bold text-mist-100">
                        Classements France AIO Metadata (optionnel)
                      </span>
                      <p className="text-[11px] leading-relaxed text-mist-400">
                        Utile uniquement si votre profil a été créé avant le 18 octobre 2026 :
                        saisissez le mot de passe de votre configuration AIO Metadata pour y
                        ajouter les Top 10 France sans changer vos clés ni votre lien.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <div className="flex-1">
                      <PasswordInput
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
                        revealLabel="Afficher le mot de passe AIO Metadata"
                        hideLabel="Masquer le mot de passe AIO Metadata"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleAioUpdate}
                      disabled={aioBusy}
                      className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-gold-500/40 px-3.5 py-2.5 text-xs font-semibold text-gold-300 transition-colors hover:bg-gold-500/10 disabled:opacity-60"
                    >
                      {aioBusy ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <RefreshCw className="w-4 h-4" />
                      )}
                      <span>{aioBusy ? "Mise à jour…" : "Mettre à jour AIO"}</span>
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
                <span className="text-xs font-bold text-mist-100 block">
                  {missingAddons.length > 0
                    ? `Addons du pack à ajouter (${missingAddons.length} disponible${missingAddons.length > 1 ? "s" : ""})`
                    : "Aucun addon à ajouter"}
                </span>

                {missingAddons.length === 0 ? (
                  <p className="rounded-xl border border-surface-border/50 bg-surface/50 px-3.5 py-3 text-[11px] leading-relaxed text-mist-400">
                    {retiredAddons.length > 0 || upgradableAddons.length > 0
                      ? "Tous les addons du pack sont déjà installés. La mise à jour actualisera votre écran d'accueil et appliquera le nettoyage ci-dessus."
                      : "Tous les addons du pack sont déjà installés sur ce profil."}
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
                  <span className="text-xs font-bold text-mist-100 block">
                    {addon.manifestLabel}
                  </span>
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
                    aria-label={addon.manifestLabel}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-surface border border-surface-border text-mist-100 text-sm focus:border-gold-500 focus:outline-hidden"
                  />
                  <p className="text-[11px] leading-relaxed text-mist-400">{addon.manifestHint}</p>
                  {addon.manifestLink && (
                    <a
                      href={addon.manifestLink.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[36px] items-center gap-1.5 text-[11px] font-semibold text-sage-300 hover:text-sage-200 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-sage-400/70"
                    >
                      <span>{addon.manifestLink.label}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  <ManifestVerifyControl
                    name={addon.name}
                    rawUrl={manifestUrls[addon.id] ?? ""}
                    resolveUrl={(raw) => resolveManifestUrlForAddon(addon.id, raw)}
                    invalidMessage={invalidManifestMessageForAddon(addon)}
                  />
                </div>
              ))}

              {needs.debrid && (
                <div className="rounded-2xl border border-surface-border/50 bg-surface-elevated/60 p-4 space-y-3">
                  <span className="text-xs font-bold text-mist-100 block">Clé du débrideur</span>
                  {storedDebrid ? (
                    <p className="flex items-start gap-2 text-[11px] leading-relaxed text-sage-300">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>
                        Clé {storedDebrid.label} déjà enregistrée dans ce profil : elle est
                        réutilisée pour les addons compatibles cochés, rien à ressaisir.
                      </span>
                    </p>
                  ) : (
                    <>
                      <div className="space-y-1.5">
                        <label htmlFor={debridProviderId} className="text-xs font-bold text-mist-100 block">
                          Débrideur
                        </label>
                        <select
                          id={debridProviderId}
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
                        <label htmlFor={debridKeyId} className="text-xs font-bold text-mist-100 block">
                          Clé API du débrideur
                        </label>
                        <PasswordInput
                          id={debridKeyId}
                          name="focale-debrid-key"
                          autoComplete="new-password"
                          spellCheck={false}
                          value={debridKey}
                          onChange={(e) => setDebridKey(e.target.value)}
                          placeholder="Collez votre clé API…"
                          revealLabel="Afficher la clé du débrideur"
                          hideLabel="Masquer la clé du débrideur"
                        />
                        <p className="text-[11px] leading-relaxed text-mist-400">
                          {debridProvider === "torbox" || debridProvider === "alldebrid"
                            ? "Une seule clé suffit : la même valeur alimente Torrentio, Comet et UwU-FR."
                            : "Une seule clé suffit : la même valeur alimente Torrentio et Comet (UwU-FR n'accepte que TorBox ou AllDebrid)."}
                        </p>
                        {debridProvider === "alldebrid" && (
                          <DebridKeyTest
                            apiKey={debridKey}
                            label="AllDebrid"
                            hint="Le test part de votre navigateur : il vérifie la clé et que votre connexion n'est pas bloquée."
                            check={checkAlldebridKey}
                          />
                        )}
                        {debridProvider === "premiumize" && (
                          <DebridKeyTest
                            apiKey={debridKey}
                            label="Premiumize"
                            hint="Le test part de votre navigateur : il vérifie la clé et que votre abonnement est actif."
                            check={checkPremiumizeKey}
                          />
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}

              {needs.tmdb && (
                <div className="rounded-2xl border border-surface-border/50 bg-surface-elevated/60 p-4 space-y-3">
                  <label htmlFor={tmdbKeyId} className="text-xs font-bold text-mist-100 block">
                    Clé TMDB
                  </label>
                  {storedTmdb ? (
                    <p className="flex items-start gap-2 text-[11px] leading-relaxed text-sage-300">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>
                        Clé TMDB déjà enregistrée dans ce profil : elle est réutilisée pour tous
                        les addons cochés, rien à ressaisir.
                      </span>
                    </p>
                  ) : (
                    <>
                      <PasswordInput
                        id={tmdbKeyId}
                        name="focale-tmdb-key"
                        autoComplete="new-password"
                        spellCheck={false}
                        value={tmdbKey}
                        onChange={(e) => setTmdbKey(e.target.value)}
                        placeholder="Collez votre clé API TMDB…"
                        revealLabel="Afficher la clé TMDB"
                        hideLabel="Masquer la clé TMDB"
                      />
                      <p className="text-[11px] leading-relaxed text-mist-400">
                        Elle sert à Loostream et UwU-FR, et sera aussi enregistrée dans votre
                        profil pour Nuvio Desktop.
                      </p>
                    </>
                  )}
                </div>
              )}

              <label className="flex items-start gap-3 rounded-2xl border border-surface-border/60 bg-surface/50 px-4 py-3.5 transition-colors hover:border-gold-500/40 cursor-pointer">
                <input
                  type="checkbox"
                  checked={reapplyFrenchDefaults}
                  onChange={(event) => setReapplyFrenchDefaults(event.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-gold-400 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-gold-400/70"
                />
                <span className="space-y-0.5">
                  <span className="block text-xs font-bold text-mist-100">
                    Réappliquer les réglages français par défaut (optionnel)
                  </span>
                  <span className="block text-[11px] leading-relaxed text-mist-400">
                    Remet l&apos;audio VF prioritaire, les sous-titres français forcés, les fiches
                    TMDB FR et les notes MDBList sur TV, mobile et ordinateur. Laissez décoché
                    pour conserver vos préférences actuelles.
                  </span>
                </span>
              </label>

              <div className="rounded-2xl border border-surface-border/50 bg-surface/50 p-4 flex items-start gap-3">
                <Info className="w-4 h-4 shrink-0 text-mist-400 mt-0.5" />
                <div className="text-[11px] leading-relaxed text-mist-400">
                  <strong className="text-mist-300 block mb-0.5">
                    Besoin de recréer AIO Metadata ou changer de débrideur ?
                  </strong>
                  {ASSISTANT_ONLY_ADDONS.map((addon) => (
                    <span key={addon.name} className="block">
                      {addon.name} : {addon.reason}
                    </span>
                  ))}{" "}
                  Passez par « Configurer mon Nuvio » sur ce même profil : vos clés et liens
                  existants y sont repris automatiquement.
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-surface-border/60">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMessage("");
                    setViewState("form");
                  }}
                  className="inline-flex min-h-[44px] items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-mist-300 border border-surface-border glass-panel hover:bg-surface-hover transition-colors"
                >
                  <span>Identifiants</span>
                </button>
                <button
                  type="button"
                  onClick={handleUpdate}
                  className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg bg-gold-400 px-4 py-3 text-sm font-semibold text-ink transition-colors hover:bg-gold-300"
                >
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>{actionButtonLabel}</span>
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
                Échange avec Nuvio en cours. Laissez cette fenêtre ouverte quelques secondes…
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
                  <strong className="text-sage-400">{target?.profileName}</strong> contient la
                  version à jour des {stats.totalCollections} catégories et {stats.totalFolders}{" "}
                  rubriques
                  {installedNames.length > 0
                    ? `, plus ${installedNames.length} addon${installedNames.length > 1 ? "s" : ""} : ${installedNames.join(", ")}`
                    : ""}
                  {upgradedNames.length > 0
                    ? ` ; mis à jour : ${upgradedNames.join(", ")}`
                    : ""}
                  {removedNames.length > 0
                    ? ` ; retirés : ${removedNames.join(", ")}`
                    : ""}
                  {reappliedDefaults ? " ; réglages français réappliqués" : ""}
                  {installedNames.length === 0 &&
                  upgradedNames.length === 0 &&
                  removedNames.length === 0 &&
                  !reappliedDefaults
                    ? ", sans changement d'addon : le pack était déjà à jour."
                    : "."}
                </p>
                {skippedNames.length > 0 && (
                  <p className="text-xs text-mist-400 mt-2 max-w-md mx-auto leading-relaxed">
                    Non installé, manifest indisponible : {skippedNames.join(", ")}. Recochez
                    l&apos;addon et relancez la mise à jour quand il sera de nouveau en ligne.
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
                    Votre écran d&apos;accueil affiche la nouvelle version à la prochaine
                    synchronisation de Nuvio, rien à réinstaller.
                  </li>
                  <li>
                    Vos clés et vos autres addons personnels sont conservés. Les changements
                    d&apos;addons apparaissent aussitôt après synchronisation.
                  </li>
                  <li>
                    Vous pouvez relancer « Mettre à jour » à tout moment depuis la barre du haut
                    ou la page d&apos;accueil.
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
                className="min-h-[44px] px-8 py-3 rounded-xl font-bold text-ink bg-gold-400 hover:bg-gold-300 shadow-glow transition-all"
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
