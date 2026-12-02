import { afterEach, describe, expect, it, vi } from "vitest";

import { POST } from "@/app/api/manifest-check/route";

/**
 * Tests du route handler POST /api/manifest-check : garde-fous d'origine, de
 * taille de corps, de validation du schéma et de délégation au contrôleur.
 */

const SITE_ORIGIN = "https://focale.example.com";

function makeRequest(
  body: string | object,
  {
    origin = SITE_ORIGIN,
    contentLength,
  }: { origin?: string | null; contentLength?: string } = {},
): Request {
  const raw = typeof body === "string" ? body : JSON.stringify(body);
  const headers = new Headers({ "Content-Type": "application/json" });
  if (origin !== null) headers.set("Origin", origin);
  if (contentLength !== undefined) headers.set("Content-Length", contentLength);
  return new Request(`${SITE_ORIGIN}/api/manifest-check`, {
    method: "POST",
    headers,
    body: raw,
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("POST /api/manifest-check", () => {
  it("refuse une requête sans en-tête Origin (403)", async () => {
    const response = await POST(
      makeRequest({ urls: ["https://v3-cinemeta.strem.io/manifest.json"] }, { origin: null }),
    );

    expect(response.status).toBe(403);
    const data = (await response.json()) as { error?: string };
    expect(data.error).toMatch(/origine/i);
  });

  it("refuse une requête venant d'une autre origine (403)", async () => {
    const response = await POST(
      makeRequest(
        { urls: ["https://v3-cinemeta.strem.io/manifest.json"] },
        { origin: "https://autre-site.example.org" },
      ),
    );

    expect(response.status).toBe(403);
  });

  it("refuse un corps annoncé au-dessus de la limite (413)", async () => {
    const response = await POST(
      makeRequest({ urls: ["https://v3-cinemeta.strem.io/manifest.json"] }, { contentLength: "999999" }),
    );

    expect(response.status).toBe(413);
  });

  it("refuse un corps réellement trop volumineux même sans Content-Length (413)", async () => {
    const huge = JSON.stringify({ urls: [`https://a.example.com/${"x".repeat(70 * 1024)}`] });
    const response = await POST(makeRequest(huge));

    expect(response.status).toBe(413);
  });

  it("refuse un JSON invalide ou une liste hors bornes (400)", async () => {
    const badJson = await POST(makeRequest("{ invalide"));
    expect(badJson.status).toBe(400);

    const emptyList = await POST(makeRequest({ urls: [] }));
    expect(emptyList.status).toBe(400);

    const tooMany = await POST(
      makeRequest({
        urls: Array.from({ length: 21 }, (_, index) => `https://a${index}.example.com/manifest.json`),
      }),
    );
    expect(tooMany.status).toBe(400);
  });

  it("refuse un hôte privé et http:// sans appeler fetch", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const response = await POST(
      makeRequest({
        urls: ["https://127.0.0.1/manifest.json", "http://addon.example.com/manifest.json"],
      }),
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(fetchMock).not.toHaveBeenCalled();

    const data = (await response.json()) as { results: Record<string, string | null> };
    expect(data.results).toEqual({
      "https://127.0.0.1/manifest.json": "hôte local ou privé refusé",
      "http://addon.example.com/manifest.json": "lien refusé : https:// obligatoire",
    });
  });

  it("rend les verdicts par URL (OK, 402, HTML) sur une requête valide", async () => {
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("vf-trailer")) {
        return new Response("Payment required", { status: 402 });
      }
      if (url.includes("frenchio")) {
        return new Response("<!doctype html><html><body>Store</body></html>", {
          status: 200,
          headers: { "Content-Type": "text/html" },
        });
      }
      return new Response(JSON.stringify({ id: "com.linvo.cinemeta", name: "Cinemeta" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    // Adresses IP publiques littérales pour éviter tout DNS réel dans les tests.
    const okUrl = "https://104.21.3.4/manifest.json";
    const paywallUrl = "https://104.21.3.5/vf-trailer/manifest.json";
    const htmlUrl = "https://104.21.3.6/frenchio/manifest.json";

    const response = await POST(makeRequest({ urls: [okUrl, paywallUrl, htmlUrl] }));

    expect(response.status).toBe(200);
    const data = (await response.json()) as { results: Record<string, string | null> };
    expect(data.results).toEqual({
      [okUrl]: null,
      [paywallUrl]: "réponse HTTP 402",
      [htmlUrl]: "réponse qui n'est pas un manifest",
    });
  });
});
