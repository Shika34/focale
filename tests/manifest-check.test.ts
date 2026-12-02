import { describe, expect, it, vi } from "vitest";

import {
  checkManifestUrl,
  isBlockedHostname,
  parseManifestCheckRequest,
} from "@/lib/manifest-check";

/**
 * Contrôle serveur d'un manifest d'addon : verdict `null` (utilisable) ou
 * raison française. Les doubles reproduisent les réponses réelles relevées le
 * 01/12/2026 (VF Trailer en 402, Frenchio en page HTML, Cinemeta en JSON).
 */

const publicLookup = vi.fn(async () => ["104.21.3.4"]);

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function fetchReturning(response: Response | (() => Response)) {
  return vi.fn(async () => (typeof response === "function" ? response() : response)) as unknown as typeof fetch;
}

describe("checkManifestUrl", () => {
  it("accepte un manifest JSON avec identifiant", async () => {
    const fetchImpl = fetchReturning(json({ id: "com.linvo.cinemeta", name: "Cinemeta" }));

    const reason = await checkManifestUrl("https://v3-cinemeta.strem.io/manifest.json", {
      fetchImpl,
      lookup: publicLookup,
    });

    expect(reason).toBeNull();
  });

  it("écarte un addon qui répond 402 (déploiement désactivé)", async () => {
    const fetchImpl = fetchReturning(new Response("Payment required", { status: 402 }));

    const reason = await checkManifestUrl("https://vf-trailer-off.vercel.app/x/manifest.json", {
      fetchImpl,
      lookup: publicLookup,
    });

    expect(reason).toBe("réponse HTTP 402");
  });

  it("écarte une page HTML servie à la place du manifest", async () => {
    const fetchImpl = fetchReturning(
      new Response("<!DOCTYPE html><html><body>Boutique</body></html>", {
        status: 200,
        headers: { "Content-Type": "text/html; charset=UTF-8" },
      }),
    );

    const reason = await checkManifestUrl("https://frenchio.elfhosted.com/x/manifest.json", {
      fetchImpl,
      lookup: publicLookup,
    });

    expect(reason).toBe("réponse qui n'est pas un manifest");
  });

  it("écarte une grosse page HTML avant de lire tout le corps", async () => {
    const bigHtml = `<!DOCTYPE html><html><body>${"a".repeat(300 * 1024)}</body></html>`;
    const fetchImpl = fetchReturning(
      new Response(bigHtml, {
        status: 200,
        headers: { "Content-Type": "text/html; charset=UTF-8" },
      }),
    );

    const reason = await checkManifestUrl("https://frenchio.elfhosted.com/x/manifest.json", {
      fetchImpl,
      lookup: publicLookup,
    });

    expect(reason).toBe("réponse qui n'est pas un manifest");
  });

  it("écarte un JSON sans identifiant", async () => {
    const fetchImpl = fetchReturning(json({ name: "vide" }));

    const reason = await checkManifestUrl("https://addon.example.com/manifest.json", {
      fetchImpl,
      lookup: publicLookup,
    });

    expect(reason).toBe("réponse qui n'est pas un manifest");
  });

  it("écarte un contenu ni JSON ni HTML", async () => {
    const fetchImpl = fetchReturning(new Response("{ tronqué", { status: 200 }));

    const reason = await checkManifestUrl("https://addon.example.com/manifest.json", {
      fetchImpl,
      lookup: publicLookup,
    });

    expect(reason).toBe("réponse illisible");
  });

  it("refuse http:// sans appeler le réseau", async () => {
    const fetchImpl = vi.fn() as unknown as typeof fetch;

    const reason = await checkManifestUrl("http://addon.example.com/manifest.json", {
      fetchImpl,
      lookup: publicLookup,
    });

    expect(reason).toBe("lien refusé : https:// obligatoire");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("refuse une IP littérale de boucle locale sans appeler le réseau", async () => {
    const fetchImpl = vi.fn() as unknown as typeof fetch;

    const reason = await checkManifestUrl("https://127.0.0.1/manifest.json", { fetchImpl, lookup: publicLookup });

    expect(reason).toBe("hôte local ou privé refusé");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("refuse un nom public qui se résout vers une adresse privée", async () => {
    const fetchImpl = vi.fn() as unknown as typeof fetch;
    const lookup = vi.fn(async () => ["93.184.216.34", "10.0.0.5"]);

    const reason = await checkManifestUrl("https://rebind.example.com/manifest.json", { fetchImpl, lookup });

    expect(reason).toBe("hôte local ou privé refusé");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("signale un hôte qui n'existe plus", async () => {
    const lookup = vi.fn(async () => {
      throw Object.assign(new Error("getaddrinfo ENOTFOUND stremio.torbox.app"), { code: "ENOTFOUND" });
    });

    const reason = await checkManifestUrl("https://stremio.torbox.app/manifest.json", {
      fetchImpl: vi.fn() as unknown as typeof fetch,
      lookup,
    });

    expect(reason).toBe("hôte introuvable");
  });

  it("suit une redirection vers un hôte public", async () => {
    const fetchImpl = vi.fn(async (url: string | URL | Request) =>
      String(url).includes("ancien")
        ? new Response(null, { status: 301, headers: { Location: "https://nouveau.example.com/manifest.json" } })
        : json({ id: "org.nouveau" }),
    ) as unknown as typeof fetch;

    const reason = await checkManifestUrl("https://ancien.example.com/manifest.json", {
      fetchImpl,
      lookup: publicLookup,
    });

    expect(reason).toBeNull();
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("refuse une redirection vers un hôte privé", async () => {
    const fetchImpl = vi.fn(
      async () => new Response(null, { status: 302, headers: { Location: "https://169.254.169.254/latest" } }),
    ) as unknown as typeof fetch;

    const reason = await checkManifestUrl("https://piege.example.com/manifest.json", {
      fetchImpl,
      lookup: publicLookup,
    });

    expect(reason).toBe("hôte local ou privé refusé");
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("abandonne après trois redirections", async () => {
    let hop = 0;
    const fetchImpl = vi.fn(async () => {
      hop += 1;
      return new Response(null, { status: 302, headers: { Location: `https://r${hop}.example.com/manifest.json` } });
    }) as unknown as typeof fetch;

    const reason = await checkManifestUrl("https://r0.example.com/manifest.json", { fetchImpl, lookup: publicLookup });

    expect(reason).toBe("trop de redirections");
    expect(fetchImpl).toHaveBeenCalledTimes(4);
  });

  it("écarte une réponse plus grosse que le plafond", async () => {
    const big = JSON.stringify({ id: "gros", pad: "x".repeat(300 * 1024) });
    const fetchImpl = fetchReturning(new Response(big, { status: 200 }));

    const reason = await checkManifestUrl("https://gros.example.com/manifest.json", {
      fetchImpl,
      lookup: publicLookup,
    });

    expect(reason).toBe("réponse trop volumineuse");
  });

  it("signale un délai dépassé", async () => {
    const fetchImpl = vi.fn(async () => {
      throw Object.assign(new Error("The operation was aborted due to timeout"), { name: "TimeoutError" });
    }) as unknown as typeof fetch;

    const reason = await checkManifestUrl("https://lent.example.com/manifest.json", {
      fetchImpl,
      lookup: publicLookup,
    });

    expect(reason).toBe("délai dépassé");
  });

  it("appelle le manifest sans cache ni suivi automatique des redirections", async () => {
    const fetchImpl = fetchReturning(json({ id: "x" }));

    await checkManifestUrl("https://addon.example.com/manifest.json", { fetchImpl, lookup: publicLookup });

    expect(fetchImpl).toHaveBeenCalledWith(
      "https://addon.example.com/manifest.json",
      expect.objectContaining({ redirect: "manual", cache: "no-store" }),
    );
  });
});

describe("isBlockedHostname", () => {
  it.each([
    "localhost",
    "LOCALHOST.",
    "api.localhost",
    "nas.local",
    "svc.internal",
    "127.0.0.1",
    "10.1.2.3",
    "172.16.0.1",
    "192.168.1.10",
    "169.254.169.254",
    "100.64.0.1",
    "0.0.0.0",
    "[::1]",
    "[fd00::1]",
    "[fe80::1]",
    "[::ffff:7f00:1]",
  ])("refuse %s", (hostname) => {
    expect(isBlockedHostname(hostname)).toBe(true);
  });

  it.each(["v3-cinemeta.strem.io", "comet.elfhosted.com", "104.21.3.4", "[2606:4700::1]"])(
    "laisse passer %s",
    (hostname) => {
      expect(isBlockedHostname(hostname)).toBe(false);
    },
  );
});

describe("parseManifestCheckRequest", () => {
  it("rend la liste d'URLs", () => {
    expect(parseManifestCheckRequest({ urls: ["https://a.example.com/manifest.json"] })).toEqual([
      "https://a.example.com/manifest.json",
    ]);
  });

  it.each([
    null,
    {},
    { urls: [] },
    { urls: "https://a.example.com" },
    { urls: [42] },
    { urls: Array.from({ length: 21 }, (_, index) => `https://a${index}.example.com/manifest.json`) },
    { urls: [`https://a.example.com/${"x".repeat(3000)}`] },
  ])("refuse %j", (body) => {
    expect(parseManifestCheckRequest(body)).toBeNull();
  });
});
