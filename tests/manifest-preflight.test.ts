import { afterEach, describe, expect, it, vi } from "vitest";

import { preflightManifests } from "@/lib/manifest-preflight";

/**
 * Contrôle des manifests avant écriture dans le profil : la fonction interroge
 * la route serveur `/api/manifest-check` (pour ne plus être bloquée par la CSP
 * ni le CORS des addons), écarte les addons défaillants et retombe sur le mode
 * prudent si la route elle-même est injoignable.
 */

const addons = [
  { name: "Torrentio", url: "https://torrentio.strem.fun/x/manifest.json" },
  { name: "Comet", url: "https://comet.elfhosted.com/y/manifest.json" },
];

function checkApiResponse(results: Record<string, string | null>, status = 200): Response {
  return new Response(JSON.stringify({ results }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("preflightManifests", () => {
  it("interroge POST /api/manifest-check et garde les addons valides", async () => {
    const fetchImpl = vi.fn(async () =>
      checkApiResponse({
        [addons[0].url]: null,
        [addons[1].url]: null,
      }),
    ) as unknown as typeof fetch;

    const { ready, failed } = await preflightManifests(addons, { fetchImpl });

    expect(failed).toEqual([]);
    expect(ready.map((addon) => addon.name)).toEqual(["Torrentio", "Comet"]);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(fetchImpl).toHaveBeenCalledWith(
      "/api/manifest-check",
      expect.objectContaining({
        method: "POST",
        cache: "no-store",
        body: JSON.stringify({ urls: [addons[0].url, addons[1].url] }),
      }),
    );
  });

  it("écarte un addon signalé en erreur par la route et conserve l'ordre", async () => {
    const fetchImpl = vi.fn(async () =>
      checkApiResponse({
        [addons[0].url]: "réponse HTTP 402",
        [addons[1].url]: null,
      }),
    ) as unknown as typeof fetch;

    const { ready, failed } = await preflightManifests(addons, { fetchImpl });

    expect(failed).toEqual([{ name: "Torrentio", reason: "réponse HTTP 402" }]);
    expect(ready.map((addon) => addon.name)).toEqual(["Comet"]);
  });

  it("écarte une page HTML ou un JSON sans identifiant signalés par la route", async () => {
    const fetchImpl = vi.fn(async () =>
      checkApiResponse({
        [addons[0].url]: "réponse qui n'est pas un manifest",
        [addons[1].url]: "réponse illisible",
      }),
    ) as unknown as typeof fetch;

    const { ready, failed } = await preflightManifests(addons, { fetchImpl });

    expect(ready).toEqual([]);
    expect(failed).toEqual([
      { name: "Torrentio", reason: "réponse qui n'est pas un manifest" },
      { name: "Comet", reason: "réponse illisible" },
    ]);
  });

  it("conserve tous les addons si la route /api/manifest-check est injoignable", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error("Network error");
    }) as unknown as typeof fetch;

    const { ready, failed } = await preflightManifests(addons, { fetchImpl });

    expect(failed).toEqual([]);
    expect(ready.map((addon) => addon.name)).toEqual(["Torrentio", "Comet"]);
  });

  it("conserve tous les addons si la route /api/manifest-check répond une erreur HTTP", async () => {
    const fetchImpl = vi.fn(async () => new Response("Service unavailable", { status: 503 })) as unknown as typeof fetch;

    const { ready, failed } = await preflightManifests(addons, { fetchImpl });

    expect(failed).toEqual([]);
    expect(ready.map((addon) => addon.name)).toEqual(["Torrentio", "Comet"]);
  });

  it("écarte un lien vide sans appeler le réseau", async () => {
    const fetchImpl = vi.fn() as unknown as typeof fetch;
    const { ready, failed } = await preflightManifests([{ name: "Lumio", url: " " }], { fetchImpl });

    expect(ready).toEqual([]);
    expect(failed).toEqual([{ name: "Lumio", reason: "lien vide" }]);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("découpe les lots de plus de 20 URLs pour respecter le plafond de la route", async () => {
    const many = Array.from({ length: 22 }, (_, index) => ({
      name: `Addon ${index}`,
      url: `https://a${index}.example.com/manifest.json`,
    }));
    const fetchImpl = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const parsed = JSON.parse(String(init?.body)) as { urls: string[] };
      const results = Object.fromEntries(parsed.urls.map((u) => [u, null]));
      return checkApiResponse(results);
    }) as unknown as typeof fetch;

    const { ready, failed } = await preflightManifests(many, { fetchImpl });

    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(failed).toEqual([]);
    expect(ready).toHaveLength(22);
  });
});
