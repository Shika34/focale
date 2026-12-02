import { lookup as dnsLookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";

/**
 * Contrôle serveur des manifests d'addons Stremio/Nuvio.
 *
 * Garde-fous anti-SSRF et anti-abus : HTTPS uniquement, blocage des hôtes
 * locaux/privés avant et après résolution DNS, suivi manuel des redirections
 * avec revalidation à chaque saut, délai global par manifest et plafond de
 * lecture du corps. Aucune URL ni clé n'est journalisée.
 */

export const MAX_MANIFEST_CHECK_URLS = 20;
export const MAX_MANIFEST_CHECK_BODY_BYTES = 64 * 1024;
export const MAX_MANIFEST_URL_LENGTH = 2048;
export const MAX_MANIFEST_REDIRECTS = 3;
export const DEFAULT_MANIFEST_TIMEOUT_MS = 6_000;
export const MAX_MANIFEST_RESPONSE_BYTES = 256 * 1024;

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

const BLOCKED_HOST_SUFFIXES = [".localhost", ".local", ".internal", ".home.arpa"];

const PRIVATE_NETWORKS = new BlockList();
// Plages IPv4 non routables, privées, locales, CGNAT, documentation et multicast.
PRIVATE_NETWORKS.addSubnet("0.0.0.0", 8, "ipv4");
PRIVATE_NETWORKS.addSubnet("10.0.0.0", 8, "ipv4");
PRIVATE_NETWORKS.addSubnet("100.64.0.0", 10, "ipv4");
PRIVATE_NETWORKS.addSubnet("127.0.0.0", 8, "ipv4");
PRIVATE_NETWORKS.addSubnet("169.254.0.0", 16, "ipv4");
PRIVATE_NETWORKS.addSubnet("172.16.0.0", 12, "ipv4");
PRIVATE_NETWORKS.addSubnet("192.0.0.0", 24, "ipv4");
PRIVATE_NETWORKS.addSubnet("192.0.2.0", 24, "ipv4");
PRIVATE_NETWORKS.addSubnet("192.168.0.0", 16, "ipv4");
PRIVATE_NETWORKS.addSubnet("198.18.0.0", 15, "ipv4");
PRIVATE_NETWORKS.addSubnet("198.51.100.0", 24, "ipv4");
PRIVATE_NETWORKS.addSubnet("203.0.113.0", 24, "ipv4");
PRIVATE_NETWORKS.addSubnet("224.0.0.0", 4, "ipv4");
PRIVATE_NETWORKS.addSubnet("240.0.0.0", 4, "ipv4");
// Plages IPv6 équivalentes (les adresses IPv4 mappées ::ffff:* sont aussi
// vérifiées contre les règles IPv4 par BlockList).
PRIVATE_NETWORKS.addSubnet("::", 128, "ipv6");
PRIVATE_NETWORKS.addSubnet("::1", 128, "ipv6");
PRIVATE_NETWORKS.addSubnet("64:ff9b::", 96, "ipv6");
PRIVATE_NETWORKS.addSubnet("64:ff9b:1::", 48, "ipv6");
PRIVATE_NETWORKS.addSubnet("100::", 64, "ipv6");
PRIVATE_NETWORKS.addSubnet("2001:db8::", 32, "ipv6");
PRIVATE_NETWORKS.addSubnet("fc00::", 7, "ipv6");
PRIVATE_NETWORKS.addSubnet("fe80::", 10, "ipv6");
PRIVATE_NETWORKS.addSubnet("ff00::", 8, "ipv6");

export type LookupFn = (hostname: string) => Promise<string[]>;

export interface CheckManifestOptions {
  timeoutMs?: number;
  maxRedirects?: number;
  maxResponseBytes?: number;
  fetchImpl?: typeof fetch;
  lookup?: LookupFn;
}

function normalizeHostname(rawHostname: string): string {
  const trimmed = rawHostname.trim().toLowerCase();
  const unwrapped = trimmed.startsWith("[") && trimmed.endsWith("]") ? trimmed.slice(1, -1) : trimmed;
  return unwrapped.replace(/\.+$/, "");
}

function isPrivateIp(ip: string): boolean {
  const clean = normalizeHostname(ip);
  if (!clean || clean.includes("%")) return true;
  const version = isIP(clean);
  if (version === 0) return true;
  return PRIVATE_NETWORKS.check(clean, version === 4 ? "ipv4" : "ipv6");
}

/**
 * Indique si un nom d'hôte ou une IP littérale vise un réseau local ou privé.
 */
export function isBlockedHostname(rawHostname: string): boolean {
  const clean = normalizeHostname(rawHostname);
  if (!clean || clean.includes("%")) return true;
  if (clean === "localhost") return true;
  if (BLOCKED_HOST_SUFFIXES.some((suffix) => clean.endsWith(suffix))) return true;
  if (isIP(clean) !== 0) return isPrivateIp(clean);
  return false;
}

/**
 * Valide le corps JSON de POST /api/manifest-check (`{ urls: string[] }`).
 * Rend `null` si le format, le nombre d'URLs ou la longueur d'une URL dépassent
 * les bornes attendues.
 */
export function parseManifestCheckRequest(body: unknown): string[] | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const { urls } = body as { urls?: unknown };
  if (!Array.isArray(urls) || urls.length === 0 || urls.length > MAX_MANIFEST_CHECK_URLS) {
    return null;
  }
  const parsed: string[] = [];
  for (const item of urls) {
    if (typeof item !== "string" || item.length > MAX_MANIFEST_URL_LENGTH) return null;
    parsed.push(item);
  }
  return parsed;
}

async function defaultLookup(hostname: string): Promise<string[]> {
  const records = await dnsLookup(hostname, { all: true, verbatim: true });
  return records.map((record) => record.address);
}

function getErrorInfo(error: unknown): { name: string; code: string } {
  const current = error && typeof error === "object" ? (error as { name?: unknown; code?: unknown; cause?: unknown }) : null;
  const cause =
    current?.cause && typeof current.cause === "object"
      ? (current.cause as { name?: unknown; code?: unknown })
      : null;
  const name =
    typeof current?.name === "string"
      ? current.name
      : typeof cause?.name === "string"
        ? cause.name
        : "";
  const code =
    typeof current?.code === "string"
      ? current.code
      : typeof cause?.code === "string"
        ? cause.code
        : "";
  return { name, code };
}

function classifyNetworkError(error: unknown): string {
  const { name, code } = getErrorInfo(error);
  if (name === "TimeoutError" || name === "AbortError") {
    return "délai dépassé";
  }
  if (code === "ENOTFOUND" || code === "ENODATA") {
    return "hôte introuvable";
  }
  // Côté serveur, aucun blocage CORS ni CSP n'intervient : un échec réseau
  // reflète un vrai défaut d'accès au manifest et justifie d'écarter l'addon.
  return "serveur injoignable";
}

async function validateTargetUrl(url: URL, lookup: LookupFn): Promise<string | null> {
  if (url.protocol !== "https:") {
    return "lien refusé : https:// obligatoire";
  }
  if (isBlockedHostname(url.hostname)) {
    return "hôte local ou privé refusé";
  }

  const cleanHost = normalizeHostname(url.hostname);
  if (isIP(cleanHost) !== 0) {
    return null;
  }

  let addresses: string[];
  try {
    addresses = await lookup(cleanHost);
  } catch (error) {
    return classifyNetworkError(error);
  }

  if (addresses.length === 0) {
    return "hôte introuvable";
  }
  if (addresses.some((address) => isPrivateIp(address))) {
    return "hôte local ou privé refusé";
  }
  return null;
}

async function readBodyWithLimit(
  response: Response,
  maxBytes: number,
): Promise<{ text: string } | { reason: string }> {
  const declaredLength = Number(response.headers.get("content-length") ?? "");
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    await response.body?.cancel().catch(() => undefined);
    return { reason: "réponse trop volumineuse" };
  }

  if (!response.body) {
    return { text: "" };
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return { reason: "réponse trop volumineuse" };
      }
      chunks.push(value);
    }
  } catch (error) {
    await reader.cancel().catch(() => undefined);
    return { reason: classifyNetworkError(error) };
  }

  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { text: new TextDecoder().decode(merged) };
}

function inspectManifestPayload(text: string, contentType: string): string | null {
  const lowerType = contentType.toLowerCase();
  const trimmed = text.trimStart();
  if (
    lowerType.includes("text/html") ||
    lowerType.includes("application/xhtml") ||
    /^<!doctype\s+html\b|^<html\b/i.test(trimmed)
  ) {
    return "réponse qui n'est pas un manifest";
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return "réponse illisible";
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return "réponse qui n'est pas un manifest";
  }
  const id = (parsed as { id?: unknown }).id;
  if (typeof id !== "string" || !id.trim()) {
    return "réponse qui n'est pas un manifest";
  }
  return null;
}

/**
 * Vérifie une URL de manifest côté serveur.
 * Rend `null` si le manifest est exploitable, sinon une raison courte en français.
 */
export async function checkManifestUrl(
  rawUrl: string,
  {
    timeoutMs = DEFAULT_MANIFEST_TIMEOUT_MS,
    maxRedirects = MAX_MANIFEST_REDIRECTS,
    maxResponseBytes = MAX_MANIFEST_RESPONSE_BYTES,
    fetchImpl = fetch,
    lookup = defaultLookup,
  }: CheckManifestOptions = {},
): Promise<string | null> {
  const trimmed = rawUrl.trim();
  if (!trimmed) return "lien vide";

  let currentUrl: URL;
  try {
    currentUrl = new URL(trimmed);
  } catch {
    return "lien invalide";
  }

  const signal = AbortSignal.timeout(timeoutMs);

  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const targetError = await validateTargetUrl(currentUrl, lookup);
    if (targetError) return targetError;

    let response: Response;
    try {
      response = await fetchImpl(currentUrl.toString(), {
        method: "GET",
        redirect: "manual",
        cache: "no-store",
        headers: { Accept: "application/json" },
        signal,
      });
    } catch (error) {
      return classifyNetworkError(error);
    }

    if (REDIRECT_STATUSES.has(response.status)) {
      await response.body?.cancel().catch(() => undefined);
      const location = response.headers.get("location");
      if (!location) return "redirection invalide";
      if (hop === maxRedirects) return "trop de redirections";
      try {
        currentUrl = new URL(location, currentUrl);
      } catch {
        return "redirection invalide";
      }
      continue;
    }

    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined);
      return `réponse HTTP ${response.status}`;
    }

    const contentType = response.headers.get("content-type") ?? "";
    const lowerType = contentType.toLowerCase();
    if (lowerType.includes("text/html") || lowerType.includes("application/xhtml")) {
      await response.body?.cancel().catch(() => undefined);
      return "réponse qui n'est pas un manifest";
    }

    const bodyResult = await readBodyWithLimit(response, maxResponseBytes);
    if ("reason" in bodyResult) {
      return bodyResult.reason;
    }

    return inspectManifestPayload(bodyResult.text, contentType);
  }

  return "trop de redirections";
}
