import { NextResponse } from "next/server";

import {
  checkManifestUrl,
  MAX_MANIFEST_CHECK_BODY_BYTES,
  parseManifestCheckRequest,
} from "@/lib/manifest-check";

/**
 * Vérifie un lot d'URLs de manifests d'addons côté serveur.
 *
 * Les manifests sont appelés depuis le serveur pour éviter les refus CSP et
 * CORS du navigateur, tout en gardant la CSP stricte. Les URLs peuvent contenir
 * des clés API : rien n'est journalisé et la réponse n'est jamais mise en cache.
 */
export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(request.url).origin) {
    return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 });
  }

  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredLength) && declaredLength > MAX_MANIFEST_CHECK_BODY_BYTES) {
    return NextResponse.json({ error: "Requête trop volumineuse." }, { status: 413 });
  }

  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }

  if (Buffer.byteLength(rawBody, "utf8") > MAX_MANIFEST_CHECK_BODY_BYTES) {
    return NextResponse.json({ error: "Requête trop volumineuse." }, { status: 413 });
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }

  const urls = parseManifestCheckRequest(parsedBody);
  if (!urls) {
    return NextResponse.json({ error: "Liste d'URLs invalide." }, { status: 400 });
  }

  const uniqueUrls = Array.from(new Set(urls));
  const verdicts = await Promise.all(
    uniqueUrls.map(async (url) => [url, await checkManifestUrl(url)] as const),
  );

  const results: Record<string, string | null> = Object.create(null) as Record<string, string | null>;
  for (const [url, reason] of verdicts) {
    results[url] = reason;
  }

  return NextResponse.json(
    { results },
    { headers: { "Cache-Control": "no-store" } },
  );
}
