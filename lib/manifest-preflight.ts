/**
 * Contrôle avant écriture : les manifests du pack sont vérifiés en une passe
 * via la route serveur `POST /api/manifest-check`.
 *
 * Un addon dont le manifest répond mal (erreur HTTP, page HTML, JSON illisible,
 * hôte absent ou délai dépassé côté serveur) est écarté au lieu d'être installé :
 * dans le profil il ne produirait ni source ni rangée, et l'accueil Nuvio
 * garderait une entrée morte impossible à distinguer d'une panne passagère.
 *
 * Passer par la route serveur évite les refus CSP et CORS du navigateur. Si la
 * route elle-même est injoignable ou répond en erreur, le contrôle ne lève
 * jamais et retombe sur le comportement prudent : les addons concernés sont
 * conservés pour ne pas bloquer l'installation.
 */

const MANIFEST_CHECK_ENDPOINT = "/api/manifest-check";
const MANIFEST_CHECK_BATCH_SIZE = 20;

export interface ManifestCandidate {
  name: string;
  url: string;
}

export interface ManifestFailure {
  name: string;
  /** Phrase prête à afficher, sans le nom de l'addon. */
  reason: string;
}

export interface PreflightResult<T extends ManifestCandidate> {
  ready: T[];
  failed: ManifestFailure[];
}

export interface PreflightOptions {
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

async function checkBatch(
  urls: readonly string[],
  timeoutMs: number,
  fetchImpl: typeof fetch,
): Promise<Map<string, string | null>> {
  const outcomes = new Map<string, string | null>();
  try {
    const response = await fetchImpl(MANIFEST_CHECK_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ urls }),
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
    if (!response.ok) return outcomes;

    const data = (await response.json()) as { results?: unknown };
    if (!data?.results || typeof data.results !== "object" || Array.isArray(data.results)) {
      return outcomes;
    }

    const results = data.results as Record<string, unknown>;
    for (const url of urls) {
      if (!Object.prototype.hasOwnProperty.call(results, url)) continue;
      const verdict = results[url];
      outcomes.set(url, typeof verdict === "string" && verdict.trim() ? verdict : null);
    }
  } catch {
    // Route /api/manifest-check injoignable ou délai dépassé côté client :
    // on retombe sur le mode prudent en conservant les addons de ce lot.
  }
  return outcomes;
}

/**
 * Vérifie les manifests via `/api/manifest-check` et sépare ceux qui répondent
 * de ceux qui échouent. L'ordre de la liste d'entrée est conservé.
 */
export async function preflightManifests<T extends ManifestCandidate>(
  addons: readonly T[],
  { timeoutMs = 10_000, fetchImpl = fetch }: PreflightOptions = {},
): Promise<PreflightResult<T>> {
  const uniqueUrls: string[] = [];
  const seen = new Set<string>();
  for (const addon of addons) {
    const trimmed = addon.url?.trim() ?? "";
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      uniqueUrls.push(trimmed);
    }
  }

  const verdicts = new Map<string, string | null>();
  if (uniqueUrls.length > 0) {
    const chunks: string[][] = [];
    for (let index = 0; index < uniqueUrls.length; index += MANIFEST_CHECK_BATCH_SIZE) {
      chunks.push(uniqueUrls.slice(index, index + MANIFEST_CHECK_BATCH_SIZE));
    }
    const batchResults = await Promise.all(
      chunks.map((chunk) => checkBatch(chunk, timeoutMs, fetchImpl)),
    );
    for (const map of batchResults) {
      for (const [url, reason] of map) {
        verdicts.set(url, reason);
      }
    }
  }

  const ready: T[] = [];
  const failed: ManifestFailure[] = [];
  for (const addon of addons) {
    const trimmed = addon.url?.trim() ?? "";
    if (!trimmed) {
      failed.push({ name: addon.name, reason: "lien vide" });
      continue;
    }
    const reason = verdicts.get(trimmed) ?? null;
    if (reason === null) ready.push(addon);
    else failed.push({ name: addon.name, reason });
  }

  return { ready, failed };
}
