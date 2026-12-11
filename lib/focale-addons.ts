/**
 * Catalogue des addons du pack Focale que la fenêtre de mise à jour peut
 * installer après coup. Chaque entrée est reconnue sur l'hôte de son manifest,
 * donc un addon déjà installé reste reconnu même si la clé de débrideur a
 * changé dans son URL.
 *
 * Lumio et StreamFusion font exception : leur manifest vient du compte de
 * l'utilisateur, l'hôte varie d'un utilisateur à l'autre. Ils sont donc
 * reconnus sur le nom déposé par l'assistant, et leur lien est demandé au
 * moment de la case cochée.
 *
 * AIO Metadata reste hors du catalogue : sa configuration est fabriquée par
 * l'assistant, avec les clés de métadonnées et les catalogues français.
 */

import { aioConfigUuid } from "@/lib/aio-update";
import { normaliseBingecatManifestUrl } from "@/lib/bingecat";
import { upgradeCometManifestUrl } from "@/lib/manifest-urls";
import { PROVIDER_GUIDES } from "@/lib/provider-guides";

/** Clés dont un addon ne peut pas se passer pour être généré. */
export interface AddonKeyNeeds {
  debrid: boolean;
  tmdb: boolean;
  /** Le manifest vient de l'utilisateur (compte Lumio, compte StreamFusion). */
  manifestUrl?: boolean;
}

export interface FocaleAddon {
  /** Identifiant interne, aussi utilisé par les tests et les cases à cocher. */
  id: string;
  name: string;
  /**
   * Hôte du manifest : c'est lui qui dit si l'addon est déjà installé. Absent
   * pour les addons dont l'hôte dépend du compte de l'utilisateur.
   */
  host?: string;
  /**
   * Hôtes connus pour les addons à manifest fourni (ex. mylumio.tv, bingecat.com),
   * reconnus en plus du nom même si le profil utilisateur porte un nom personnalisé.
   */
  knownHosts?: readonly string[];
  description: string;
  needs: AddonKeyNeeds;
  /** Libellé du champ de lien, pour les addons à manifest fourni. */
  manifestLabel?: string;
  /** Où trouver ce lien, en une phrase. */
  manifestHint?: string;
  /** Page du compte où copier le lien de manifest. */
  manifestLink?: { url: string; label: string };
}

/** Addon déjà installé dans un profil, tel que Nuvio le renvoie. */
export interface InstalledAddon {
  name: string;
  url: string;
}

export const FOCALE_ADDONS: readonly FocaleAddon[] = [
  {
    id: "cinemeta",
    name: "Cinemeta",
    host: "v3-cinemeta.strem.io",
    description: "Affiches, titres et fiches des films et séries.",
    needs: { debrid: false, tmdb: false },
  },
  {
    id: "opensubtitles",
    name: "OpenSubtitles v3",
    host: "opensubtitles-v3.strem.io",
    description: "Ajoute une piste de sous-titres français à n'importe quel fichier.",
    needs: { debrid: false, tmdb: false },
  },
  {
    id: "subsense",
    name: "SubSense",
    host: "subsense.nepiraw.com",
    description:
      "Sous-titres français d'abord, anglais en secours, dix par langue : la liste reste courte au lieu des centaines de pistes d'OpenSubtitles.",
    needs: { debrid: false, tmdb: false },
  },
  {
    id: "torrentio",
    name: "Torrentio",
    host: "torrentio.strem.fun",
    description: "Le scraper principal, réglé sur votre débrideur.",
    needs: { debrid: true, tmdb: false },
  },
  {
    id: "comet",
    name: "Comet",
    host: "comet.elfhosted.com",
    description: "Second scraper, plus rapide sur certains titres.",
    needs: { debrid: true, tmdb: false },
  },
  {
    id: "loostream",
    name: "Loostream",
    host: "loostream.nipva.com",
    description: "Sources francophones directes en VF et VOSTFR, sans débrideur.",
    needs: { debrid: false, tmdb: true },
  },
  {
    id: "uwu-fr",
    name: "UwU-FR",
    host: "uwu.creepso.com",
    description: "Animés en VF et VOSTFR.",
    needs: { debrid: true, tmdb: true },
  },
  {
    id: "bingecat",
    name: "Bingecat",
    knownHosts: ["bingecat.com"],
    description:
      "Recommandations personnelles : « Pour vous » se remplit à partir de votre historique Bingecat.",
    needs: { debrid: false, tmdb: false, manifestUrl: true },
    manifestLabel: "Lien de manifest Bingecat",
    manifestHint:
      "Sur bingecat.com, connectez-vous, configurez votre addon puis copiez son lien de manifest (…/stremio/<identifiant>/manifest.json).",
    manifestLink: { url: "https://bingecat.com/", label: "Ouvrir Bingecat" },
  },
  {
    id: "lumio",
    name: "Lumio",
    knownHosts: ["mylumio.tv"],
    description: "Vos sources réglées chez Lumio, avec ses préférences francophones.",
    needs: { debrid: false, tmdb: false, manifestUrl: true },
    manifestLabel: "Lien d'installation Lumio",
    manifestHint:
      "Sur mylumio.tv, ouvrez Installation → Nuvio et copiez le « Lien d'installation » (https://mylumio.tv/…/manifest.json).",
    manifestLink: { url: PROVIDER_GUIDES.lumio.keyUrl, label: PROVIDER_GUIDES.lumio.keyLabel },
  },
  {
    id: "streamfusion",
    name: "StreamFusion",
    knownHosts: ["streamfusion.stremio-epsilon.ca"],
    description: "Votre configuration StreamFusion, telle que vous l'avez réglée.",
    needs: { debrid: false, tmdb: false, manifestUrl: true },
    manifestLabel: "Lien de manifest StreamFusion",
    manifestHint: "Sur StreamFusion, copiez le lien de manifest de votre configuration.",
    manifestLink: {
      url: PROVIDER_GUIDES.streamfusion.keyUrl,
      label: PROVIDER_GUIDES.streamfusion.keyLabel,
    },
  },
];

/**
 * Addons du pack que la mise à jour ne sait pas fabriquer : leur manifest
 * dépend d'une configuration créée par l'assistant. Affichés pour mémoire.
 */
export const ASSISTANT_ONLY_ADDONS: readonly { name: string; reason: string }[] = [
  {
    name: "AIO Metadata",
    reason:
      "sa configuration est créée par l'assistant, avec vos clés de métadonnées et vos catalogues français.",
  },
];

/** Hôte d'une URL de manifest, en minuscules ; chaîne vide si l'URL est illisible. */
export function addonHost(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return "";
  try {
    return new URL(trimmed).hostname.toLowerCase();
  } catch {
    return "";
  }
}

/**
 * Ligne d'addon déjà installée correspondant à cet addon du pack, ou `null`.
 * La comparaison se fait sur `host`, ou sur `knownHosts` / le nom quand l'hôte
 * peut varier d'un utilisateur à l'autre (Lumio, StreamFusion, Bingecat).
 */
export function findInstalledAddonRow(
  addon: FocaleAddon,
  installed: readonly InstalledAddon[],
): InstalledAddon | null {
  if (addon.host) {
    return installed.find((row) => addonHost(row.url) === addon.host) ?? null;
  }
  if (addon.knownHosts && addon.knownHosts.length > 0) {
    const byHost = installed.find((row) => addon.knownHosts!.includes(addonHost(row.url)));
    if (byHost) return byHost;
  }
  const name = addon.name.trim().toLowerCase();
  return installed.find((row) => row.name.trim().toLowerCase() === name) ?? null;
}

/**
 * Vrai quand le profil contient déjà cet addon.
 */
export function isAddonInstalled(
  addon: FocaleAddon,
  installed: readonly InstalledAddon[],
): boolean {
  return findInstalledAddonRow(addon, installed) !== null;
}

/** Addons du pack déjà en place, puis ceux qui manquent, dans l'ordre du catalogue. */
export function splitFocaleAddons(installed: readonly InstalledAddon[]): {
  installed: FocaleAddon[];
  missing: FocaleAddon[];
} {
  const present: FocaleAddon[] = [];
  const missing: FocaleAddon[] = [];

  for (const addon of FOCALE_ADDONS) {
    if (isAddonInstalled(addon, installed)) present.push(addon);
    else missing.push(addon);
  }

  return { installed: present, missing };
}

/**
 * Clés à demander pour une sélection d'addons : `debrid` et `tmdb` valent vrai
 * une seule fois, même si plusieurs addons cochés réclament la même clé. Le
 * formulaire n'affiche donc jamais deux champs pour la même clé.
 */
export function neededKeys(ids: readonly string[]): { debrid: boolean; tmdb: boolean } {
  const needs = { debrid: false, tmdb: false };

  for (const addon of FOCALE_ADDONS) {
    if (!ids.includes(addon.id)) continue;
    if (addon.needs.debrid) needs.debrid = true;
    if (addon.needs.tmdb) needs.tmdb = true;
  }

  return needs;
}

/** Addons cochés dont le lien de manifest reste à saisir, dans l'ordre du catalogue. */
export function addonsNeedingManifestUrl(ids: readonly string[]): FocaleAddon[] {
  return FOCALE_ADDONS.filter((addon) => addon.needs.manifestUrl && ids.includes(addon.id));
}

/** Clé TMDB enregistrée dans le profil Nuvio, ou chaîne vide. */
export function storedTmdbKey(credentials: Readonly<Record<string, string>>): string {
  return credentials.tmdb?.trim() ?? "";
}

/** Nom lisible des débrideurs dont Nuvio accepte une clé de profil. */
const STORED_DEBRID_LABELS: Record<string, string> = {
  torbox: "TorBox",
  premiumize: "Premiumize",
  realdebrid: "Real-Debrid",
};

/** Addon retiré du pack Focale (hébergeur fermé ou hors ligne). */
export interface RetiredAddon {
  id: string;
  name: string;
  host: string;
  reason: string;
}

/** Addon déjà installé dont le manifest doit être remplacé par une version à jour. */
export interface AddonUpgrade {
  id: string;
  name: string;
  oldUrl: string;
  newUrl: string;
  reason: string;
}

/**
 * Addons autrefois installés par Focale dont les instances publiques sont
 * hors ligne ou retirées : la fenêtre de mise à jour les retire du profil
 * sans toucher aux autres addons de l'utilisateur.
 */
export const RETIRED_ADDONS: readonly RetiredAddon[] = [
  {
    id: "frenchio",
    name: "Frenchio",
    host: "frenchio.elfhosted.com",
    reason: "retiré d'ElfHosted",
  },
  {
    id: "vf-trailer",
    name: "VF Trailer",
    host: "vf-trailer-off.vercel.app",
    reason: "service hors ligne",
  },
];

/** Addons retirés du pack qui sont encore présents dans ce profil. */
export function findRetiredAddons(installed: readonly InstalledAddon[]): RetiredAddon[] {
  const hosts = new Set(installed.map((row) => addonHost(row.url)).filter(Boolean));
  return RETIRED_ADDONS.filter((addon) => hosts.has(addon.host));
}

/**
 * Addons du pack déjà présents dans le profil dont les réglages de manifest
 * peuvent être mis à jour sur place, sans redemander aucune clé.
 */
export function findUpgradableAddons(installed: readonly InstalledAddon[]): AddonUpgrade[] {
  const upgrades: AddonUpgrade[] = [];

  for (const row of installed) {
    const newUrl = upgradeCometManifestUrl(row.url);
    if (newUrl) {
      upgrades.push({
        id: "comet",
        name: row.name.trim() || "Comet",
        oldUrl: row.url,
        newUrl,
        reason: "flux en cache uniquement et accès aux torrents de votre débrideur",
      });
    }
  }

  return upgrades;
}

/** Clé de débrideur déjà enregistrée dans le profil, avec son fournisseur.
 * AllDebrid n'y figure jamais : Nuvio ne le connaît pas, sa clé ne vit que
 * dans les manifests Torrentio, Comet et UwU-FR.
 */
export function storedDebridKey(
  credentials: Readonly<Record<string, string>>,
): { provider: string; label: string; key: string } | null {
  for (const [provider, label] of Object.entries(STORED_DEBRID_LABELS)) {
    const key = credentials[`debrid:${provider}`]?.trim();
    if (key) return { provider, label, key };
  }
  return null;
}

/** Ensemble des clés déjà enregistrées dans un profil Nuvio existant. */
export interface StoredProfileKeys {
  tmdbKey: string;
  mdblistKey: string;
  torboxKey: string;
  realdebridKey: string;
  premiumizeKey: string;
}

/** Extrait toutes les clés stockées dans le profil pour pré-remplir le configurateur. */
export function storedProfileKeys(
  credentials: Readonly<Record<string, string>>,
): StoredProfileKeys {
  return {
    tmdbKey: credentials.tmdb?.trim() ?? "",
    mdblistKey: credentials.mdblist?.trim() ?? "",
    torboxKey: credentials["debrid:torbox"]?.trim() ?? "",
    realdebridKey: credentials["debrid:realdebrid"]?.trim() ?? "",
    premiumizeKey: credentials["debrid:premiumize"]?.trim() ?? "",
  };
}

/** Clés retrouvées dans les URLs de manifests Focale déjà installés sur le profil. */
export interface ExtractedManifestKeys {
  torboxKey: string;
  alldebridKey: string;
  realdebridKey: string;
  premiumizeKey: string;
  tmdbKey: string;
}

function decodeBase64PathJson(url: string): Record<string, unknown> | null {
  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    return null;
  }
  const segments = parsed.pathname.split("/").filter(Boolean);
  if (segments.length !== 2 || segments[1].toLowerCase() !== "manifest.json") return null;

  const raw = decodeURIComponent(segments[0]).replace(/-/g, "+").replace(/_/g, "/");
  const padding = raw.length % 4 === 0 ? "" : "=".repeat(4 - (raw.length % 4));
  try {
    const binary = atob(`${raw}${padding}`);
    const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
    const decoded: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return decoded && typeof decoded === "object" && !Array.isArray(decoded)
      ? (decoded as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/**
 * Relit en lecture seule les clés API déjà encodées dans les manifests Focale
 * installés (Torrentio, Comet, Loostream, UwU-FR). Indispensable pour AllDebrid
 * (que Nuvio ne stocke jamais dans `provider_credentials`) et pour les anciens
 * profils.
 */
export function extractKeysFromInstalledAddons(
  installed: readonly InstalledAddon[],
): ExtractedManifestKeys {
  const found: ExtractedManifestKeys = {
    torboxKey: "",
    alldebridKey: "",
    realdebridKey: "",
    premiumizeKey: "",
    tmdbKey: "",
  };

  const setIfEmpty = (field: keyof ExtractedManifestKeys, raw: unknown) => {
    if (found[field]) return;
    if (typeof raw !== "string") return;
    const clean = raw.trim();
    if (clean) found[field] = clean;
  };

  for (const row of installed) {
    const host = addonHost(row.url);

    if (host === "torrentio.strem.fun") {
      try {
        const parsed = new URL(row.url.trim());
        const segments = parsed.pathname.split("/").filter(Boolean);
        if (segments.length >= 2 && segments.at(-1)?.toLowerCase() === "manifest.json") {
          const configPart = decodeURIComponent(segments[0]);
          for (const entry of configPart.split("|")) {
            const eq = entry.indexOf("=");
            if (eq <= 0) continue;
            const key = entry.slice(0, eq).trim().toLowerCase();
            const val = entry.slice(eq + 1).trim();
            if (key === "torbox") setIfEmpty("torboxKey", val);
            else if (key === "alldebrid") setIfEmpty("alldebridKey", val);
            else if (key === "realdebrid") setIfEmpty("realdebridKey", val);
            else if (key === "premiumize") setIfEmpty("premiumizeKey", val);
          }
        }
      } catch {
        // URL Torrentio non standard : ignorée.
      }
      continue;
    }

    if (host === "comet.elfhosted.com") {
      const cfg = decodeBase64PathJson(row.url);
      if (Array.isArray(cfg?.debridServices)) {
        for (const item of cfg.debridServices) {
          if (!item || typeof item !== "object") continue;
          const record = item as { service?: unknown; apiKey?: unknown };
          const service = typeof record.service === "string" ? record.service.toLowerCase() : "";
          if (service === "torbox") setIfEmpty("torboxKey", record.apiKey);
          else if (service === "alldebrid") setIfEmpty("alldebridKey", record.apiKey);
          else if (service === "realdebrid") setIfEmpty("realdebridKey", record.apiKey);
          else if (service === "premiumize") setIfEmpty("premiumizeKey", record.apiKey);
        }
      }
      continue;
    }

    if (host === "loostream.nipva.com") {
      const cfg = decodeBase64PathJson(row.url);
      setIfEmpty("tmdbKey", cfg?.tmdbKey);
      continue;
    }

    if (host === "uwu.creepso.com") {
      const cfg = decodeBase64PathJson(row.url);
      setIfEmpty("torboxKey", cfg?.torbox_key);
      setIfEmpty("alldebridKey", cfg?.alldebrid_key);
      setIfEmpty("tmdbKey", cfg?.tmdb_key);
    }
  }

  return found;
}

export interface EffectiveProfileKeys extends StoredProfileKeys {
  alldebridKey: string;
}

/**
 * Fusionne les clés stockées dans le profil Nuvio (prioritaires) avec celles
 * relues depuis les manifests déjà installés (dont AllDebrid).
 */
export function effectiveProfileKeys(
  credentials: Readonly<Record<string, string>>,
  installed: readonly InstalledAddon[],
): EffectiveProfileKeys {
  const stored = storedProfileKeys(credentials);
  const fromAddons = extractKeysFromInstalledAddons(installed);
  return {
    tmdbKey: stored.tmdbKey || fromAddons.tmdbKey,
    mdblistKey: stored.mdblistKey,
    torboxKey: stored.torboxKey || fromAddons.torboxKey,
    alldebridKey: fromAddons.alldebridKey,
    realdebridKey: stored.realdebridKey || fromAddons.realdebridKey,
    premiumizeKey: stored.premiumizeKey || fromAddons.premiumizeKey,
  };
}

/**
 * Clé TMDB effective d'un profil (stockée côté Nuvio, ou à défaut relue depuis
 * Loostream / UwU-FR déjà installés).
 */
export function effectiveTmdbKey(
  credentials: Readonly<Record<string, string>>,
  installed: readonly InstalledAddon[],
): string {
  return storedTmdbKey(credentials) || extractKeysFromInstalledAddons(installed).tmdbKey;
}

/**
 * Clé de débrideur effective d'un profil (stockée côté Nuvio, ou à défaut relue
 * depuis Torrentio / Comet / UwU-FR, notamment pour AllDebrid).
 */
export function effectiveDebridKey(
  credentials: Readonly<Record<string, string>>,
  installed: readonly InstalledAddon[],
): { provider: string; label: string; key: string } | null {
  const stored = storedDebridKey(credentials);
  if (stored) return stored;

  const fromAddons = extractKeysFromInstalledAddons(installed);
  const candidates: readonly { provider: string; label: string; key: string }[] = [
    { provider: "torbox", label: "TorBox", key: fromAddons.torboxKey },
    { provider: "alldebrid", label: "AllDebrid", key: fromAddons.alldebridKey },
    { provider: "realdebrid", label: "Real-Debrid", key: fromAddons.realdebridKey },
    { provider: "premiumize", label: "Premiumize", key: fromAddons.premiumizeKey },
  ];
  return candidates.find((entry) => Boolean(entry.key)) ?? null;
}

/** Addons personnels et options déjà en place sur un profil Nuvio existant. */
export interface ExtractedProfileAddons {
  aioMetadataUrl: string;
  lumioManifestUrl: string;
  streamFusionManifestUrl: string;
  bingecatManifestUrl: string;
  hasLoostream: boolean;
  hasUwuFr: boolean;
}

/**
 * Retrouve les liens personnalisés (AIO Metadata, Lumio, StreamFusion, Bingecat)
 * et addons optionnels déjà installés sur un profil, afin de les reprendre sans
 * ressaisie lorsqu'un utilisateur relance le configurateur sur un profil existant.
 */
export function extractProfileAddons(
  installed: readonly InstalledAddon[],
): ExtractedProfileAddons {
  const byId = (id: string) => {
    const addon = FOCALE_ADDONS.find((entry) => entry.id === id);
    return addon ? findInstalledAddonRow(addon, installed) : null;
  };

  const aioRow = aioConfigUuid(installed)
    ? installed.find(
        (row) =>
          addonHost(row.url) === "aiometadata.elfhosted.com" &&
          /\/stremio\/[A-Za-z0-9-]{8,}\//.test(row.url),
      ) ?? null
    : null;

  return {
    aioMetadataUrl: aioRow?.url.trim() ?? "",
    lumioManifestUrl: byId("lumio")?.url.trim() ?? "",
    streamFusionManifestUrl: byId("streamfusion")?.url.trim() ?? "",
    bingecatManifestUrl: byId("bingecat")?.url.trim() ?? "",
    hasLoostream: byId("loostream") !== null,
    hasUwuFr: byId("uwu-fr") !== null,
  };
}

/**
 * URL Bingecat à utiliser lors d'une mise à jour des collections : le nouveau
 * lien saisi prime, sinon celui déjà installé dans le profil est conservé afin
 * de ne jamais effacer les rangées « Pour vous ».
 */
export function resolveBingecatUrlForUpdate(
  overrideUrl: string,
  installed: readonly InstalledAddon[],
): string {
  const explicit = normaliseBingecatManifestUrl(overrideUrl);
  if (explicit) return explicit;
  const bingecatAddon = FOCALE_ADDONS.find((addon) => addon.id === "bingecat");
  const existingRow = bingecatAddon ? findInstalledAddonRow(bingecatAddon, installed) : null;
  return existingRow ? normaliseBingecatManifestUrl(existingRow.url) : "";
}
