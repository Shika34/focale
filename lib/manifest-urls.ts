/**
 * Génération des URLs de manifests personnalisés.
 *
 * Seuls les addons dont le format d'URL est stable et public sont générés ici :
 * - Lumio : l'URL de manifest est celle du profil de l'utilisateur sur mylumio.tv ;
 * - Torrentio : les clés de débrideur passent en paramètres de requête ;
 * - Comet : la configuration JSON est encodée en base64 dans le chemin
 *   (format produit par la page /configure de Comet, btoa(JSON.stringify(settings))) ;
 * - Loostream et UwU-FR : même principe, la configuration complète est encodée
 *   en base64 dans le chemin (formats relevés sur leur page /configure) ;
 * - StreamFusion : configuration stockée côté serveur (compte + mot de passe),
 *   l'URL de manifest est fournie par l'utilisateur, comme Lumio.
 *
 * AIO Metadata et AIOStreams stockent leur configuration côté serveur
 * (UUID + mot de passe) : leur manifest est fourni par l'utilisateur.
 *
 * Débrideurs : TorBox, AllDebrid, Real-Debrid et Premiumize. Torrentio et Comet
 * acceptent plusieurs clés en même temps (manifests vérifiés : « Torrentio
 * AD/TB » → « Torrentio RD/PM », « Comet | ElfHosted | TB+AD » → « Comet |
 * ElfHosted | RD+PM »), les clés vides étant simplement omises.
 *
 * Chaque addon n'accepte qu'une partie de ces débrideurs : Torrentio et Comet
 * prennent les quatre, UwU-FR ne prend que TorBox et AllDebrid (pages
 * /configure relevées). `debridEntriesFor` restreint donc les clés avant de
 * construire chaque manifest : un débrideur non reconnu par un addon l'aurait
 * laissé sans débrideur, ou pire, avec une entrée invalide.
 */

const TORRENTIO_BASE = "https://torrentio.strem.fun";
const COMET_BASE = "https://comet.elfhosted.com";
const LOOSTREAM_BASE = "https://loostream.nipva.com";
const UWU_FR_BASE = "https://uwu.creepso.com";
/** Hôte inscrit dans la configuration UwU-FR (l'addon le réutilise pour ses liens). */
const UWU_FR_HOST = "uwu.creepso.com";
/**
 * Sous-titres français et anglais, 10 par langue au maximum.
 * L'instance officielle OpenSubtitles v3 renvoie toutes les langues : sans
 * plafond, une seule piste française se noie sous des centaines de lignes
 * anglaises. Le préfixe du chemin est un identifiant au hasard côté addon : une
 * valeur fixe suffit, la configuration étant la même pour tous les profils.
 */
const SUBSENSE_BASE = "https://subsense.nepiraw.com";
const SUBSENSE_PROFILE_PREFIX = "focale01";


/** Clés de débrideur saisies à l'étape 2 de l'assistant. */
interface DebridKeys {
  torboxApiKey?: string;
  alldebridApiKey?: string;
  realdebridApiKey?: string;
  premiumizeApiKey?: string;
}

/** Un débrideur renseigné, sous l'identifiant attendu par Torrentio et Comet. */
interface DebridEntry {
  id: "torbox" | "alldebrid" | "realdebrid" | "premiumize";
  apiKey: string;
}

const DEBRIDERS: { id: DebridEntry["id"]; name: string; read: (keys: DebridKeys) => string | undefined }[] = [
  { id: "torbox", name: "TorBox", read: (keys) => keys.torboxApiKey },
  { id: "alldebrid", name: "AllDebrid", read: (keys) => keys.alldebridApiKey },
  { id: "realdebrid", name: "Real-Debrid", read: (keys) => keys.realdebridApiKey },
  { id: "premiumize", name: "Premiumize", read: (keys) => keys.premiumizeApiKey },
];

/** Débrideurs réellement renseignés, dans l'ordre ci-dessus. */
export function debridEntries(keys: DebridKeys): DebridEntry[] {
  return debridEntriesFor(keys, DEBRIDERS.map(({ id }) => id));
}

/**
 * Débrideurs renseignés qu'un addon donné sait lire, dans l'ordre ci-dessus.
 * Les identifiants sont ceux attendus par Torrentio et Comet ; ils servent
 * aussi de clés de préférence pour UwU-FR (`debrid_preferred`).
 */
export function debridEntriesFor(
  keys: DebridKeys,
  allowed: readonly DebridEntry["id"][],
): DebridEntry[] {
  return DEBRIDERS.flatMap(({ id, read }) => {
    const apiKey = read(keys)?.trim();
    return apiKey && allowed.includes(id) ? [{ id, apiKey }] : [];
  });
}

/** Débrideurs retenus par UwU-FR : TorBox et AllDebrid seulement. */
const UWU_FR_DEBRIDER_IDS = ["torbox", "alldebrid"] as const;

const ADDON_DEBRIDER_IDS = {
  "uwu-fr": UWU_FR_DEBRIDER_IDS,
} as const;

/** Vrai quand au moins une clé de débrideur renseignée est lue par cet addon. */
export function debridUsableBy(
  keys: DebridKeys,
  addon: keyof typeof ADDON_DEBRIDER_IDS,
): boolean {
  return debridEntriesFor(keys, ADDON_DEBRIDER_IDS[addon]).length > 0;
}

/** Noms français des débrideurs retenus : « TorBox », « TorBox et AllDebrid », « ». */
export function debridNames(keys: DebridKeys): string {
  const names = DEBRIDERS.filter(({ read }) => read(keys)?.trim()).map(({ name }) => name);
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} et ${names[names.length - 1]}`;
}

/** Encode une config JSON en base64 UTF-8 puis l'insère dans le chemin du manifest. */
function base64ManifestUrl(
  baseUrl: string,
  config: Record<string, unknown>,
): string {
  return `${baseUrl}/${base64Utf8Config(config)}/manifest.json`;
}

/**
 * Manifest fourni par l'utilisateur (Lumio, StreamFusion, Bingecat) :
 * n'accepte qu'une URL http(s) dont le chemin se termine par `/manifest.json`.
 */
export function buildProvidedManifestUrl(customUrl?: string): string {
  const trimmed = customUrl?.trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "";
    return parsed.pathname.toLowerCase().endsWith("/manifest.json") ? trimmed : "";
  } catch {
    return "";
  }
}

/** Manifest Lumio : URL du profil Lumio fournie par l'utilisateur. */
export function buildLumioUrl(customUrl?: string): string {
  return buildProvidedManifestUrl(customUrl);
}

/** Manifest StreamFusion : URL du compte StreamFusion fournie par l'utilisateur. */
export function buildStreamFusionUrl(customUrl?: string): string {
  return buildProvidedManifestUrl(customUrl);
}

/** Encode une config JSON en base64 UTF-8 (accents des pseudos compris). */
function base64Utf8Config(config: Record<string, unknown>): string {
  const bytes = new TextEncoder().encode(JSON.stringify(config));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

/**
 * Manifest Loostream : configuration complète dans le chemin.
 * Reprend les valeurs par défaut de la page /configure (mode Direct, 1080p,
 * langues MULTI/VF/VOSTFR/VO, réponse dès 5 flux, tri par langue). Le pseudo
 * est obligatoire côté addon : il vient du nom du profil Nuvio.
 */
export function buildLoostreamUrl(tmdbApiKey: string | undefined, pseudo: string): string {
  const tmdbKey = tmdbApiKey?.trim();
  if (!tmdbKey) return "";
  return `${LOOSTREAM_BASE}/${base64Utf8Config({
    tmdbKey,
    proxy: "direct",
    prefQuality: "1080p",
    langOrder: ["MULTI", "VF", "VOSTFR", "VO"],
    minStreams: 5,
    sortBy: "language",
    pseudo: pseudo.trim() || "Focale",
  })}/manifest.json`;
}

/**
 * Manifest UwU-FR : configuration complète dans le chemin.
 * L'addon exige une clé TMDB et un débrideur. Les réglages reprennent le preset
 * « recommandé » de sa page /configure, avec les sous-titres français seuls.
 */
export function buildUwuFrUrl(keys: DebridKeys, tmdbApiKey: string | undefined): string {
  const tmdbKey = tmdbApiKey?.trim();
  const debrid = debridEntriesFor(keys, UWU_FR_DEBRIDER_IDS);
  if (!tmdbKey || debrid.length === 0) return "";
  const keyOf = (id: DebridEntry["id"]) => debrid.find((entry) => entry.id === id)?.apiKey ?? null;
  return `${UWU_FR_BASE}/${base64Utf8Config({
    profile_uid: "",
    expert_mode: false,
    active_preset: null,
    alldebrid_key: keyOf("alldebrid"),
    torbox_key: keyOf("torbox"),
    tmdb_key: tmdbKey,
    sort_priority: ["lang", "fidelity", "resolution", "seeders"],
    sort_languages: [
      "VF",
      "MULTI_VF",
      "VOSTFR",
      "DICE_MULTI_VF",
      "DICE_MULTI_SUBS",
    ],
    nekobt_key: "",
    tr4ker_key: null,
    c411_key: null,
    yggreborn_key: null,
    subsource_key: null,
    subdl_key: null,
    opensubtitles_key: null,
    betaseries_key: null,
    addon_host: UWU_FR_HOST,
    exc_4k: false,
    exc_1080p: false,
    exc_720p: false,
    exc_576p: false,
    exc_480p: false,
    exc_inconnu: false,
    exc_cam: true,
    exc_web: false,
    exc_bd: false,
    exc_3d: true,
    exc_dv: false,
    exc_dts: false,
    exc_av1: false,
    exc_hevc: false,
    limit_size_enabled: false,
    limit_size_val: "5",
    limit_res_enabled: false,
    limit_res_val: "3",
    limit_global_enabled: true,
    limit_global_val: "10",
    fallback_vo: true,
    allow_nsfw: false,
    show_uncached: false,
    prefer_vostfr: true,
    guarantee_720p: true,
    use_fidelity: true,
    strict_res: false,
    prefer_single_episodes: false,
    dedup_results: true,
    limit_seeders_enabled: false,
    limit_seeders_val: "5",
    debrid_merge: true,
    debrid_preferred: debrid[0].id,
    disable_proxy: false,
    subs_enabled: true,
    subs_languages: ["fre"],
    subs_limits: { fre: 6 },
    adjust_mode: true,
  })}/manifest.json`;
}

/**
 * Manifest SubSense : sous-titres français d'abord, anglais en secours, dix par
 * langue. L'instance officielle OpenSubtitles v3 renvoie toutes les langues
 * sans plafond ; celle-ci garde une liste courte et lisible.
 */
export function buildSubSenseUrl(): string {
  return `${SUBSENSE_BASE}/${SUBSENSE_PROFILE_PREFIX}-${encodeURIComponent(
    JSON.stringify({ languages: ["fr", "en"], maxSubtitles: 10 }),
  )}/manifest.json`;
}

/** Manifest Torrentio avec les débrideurs renseignés et le filtre de langue. */
export function buildTorrentioUrl(keys: DebridKeys): string {
  const segments = [
    "sort=qualityfilter",
    "language=french,english",
    ...debridEntries(keys).map((entry) => `${entry.id}=${entry.apiKey}`),
  ];
  return `${TORRENTIO_BASE}/${segments.join("|")}/manifest.json`;
}

/**
 * Manifest Comet avec les débrideurs renseignés.
 * Le schéma reproduit exactement celui du formulaire /configure de Comet, avec
 * uniquement des flux en cache (`cachedOnly`) et la remontée des torrents du
 * compte débrideur (`scrapeDebridAccountTorrents`, dont les uploads TorBox).
 */
export function buildCometUrl(keys: DebridKeys): string {
  return base64ManifestUrl(COMET_BASE, {
    maxResultsPerResolution: 0,
    maxSize: 0,
    cachedOnly: true,
    sortCachedUncachedTogether: false,
    removeTrash: true,
    resultFormat: ["all"],
    debridServices: debridEntries(keys).map((entry) => ({
      service: entry.id,
      apiKey: entry.apiKey,
    })),
    enableTorrent: false,
    deduplicateStreams: false,
    scrapeDebridAccountTorrents: true,
    debridStreamProxyPassword: "",
    languages: { required: [], allowed: [], exclude: [], preferred: ["fr"] },
    resolutions: {},
    options: {
      remove_ranks_under: 0,
      allow_english_in_languages: false,
      remove_unknown_languages: false,
    },
  });
}

/**
 * Met à jour un manifest Comet déjà installé dans un profil pour activer
 * `cachedOnly` et `scrapeDebridAccountTorrents`, en conservant intactes toutes
 * ses clés de débrideurs et préférences existantes.
 *
 * Renvoie `null` si l'URL n'est pas un manifest Comet configuré avec au moins
 * un débrideur, ou si les deux réglages sont déjà actifs.
 */
export function upgradeCometManifestUrl(url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    return null;
  }
  if (parsed.hostname.toLowerCase() !== "comet.elfhosted.com") return null;

  const segments = parsed.pathname.split("/").filter(Boolean);
  if (segments.length !== 2 || segments[1] !== "manifest.json") return null;

  const raw = segments[0].replace(/-/g, "+").replace(/_/g, "/");
  const padding = raw.length % 4 === 0 ? "" : "=".repeat(4 - (raw.length % 4));

  let config: Record<string, unknown>;
  try {
    const binary = atob(`${raw}${padding}`);
    const bytes = Uint8Array.from(binary, (ch) => ch.charCodeAt(0));
    const decoded: unknown = JSON.parse(new TextDecoder().decode(bytes));
    if (!decoded || typeof decoded !== "object" || Array.isArray(decoded)) return null;
    config = decoded as Record<string, unknown>;
  } catch {
    return null;
  }

  if (!Array.isArray(config.debridServices) || config.debridServices.length === 0) {
    return null;
  }
  if (config.cachedOnly === true && config.scrapeDebridAccountTorrents === true) {
    return null;
  }

  return `${COMET_BASE}/${base64Utf8Config({
    ...config,
    cachedOnly: true,
    scrapeDebridAccountTorrents: true,
  })}/manifest.json`;
}
