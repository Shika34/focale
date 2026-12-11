import { afterEach, describe, expect, it, vi } from "vitest";

import { POST } from "@/app/api/aiometadata/route";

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
  return new Request(`${SITE_ORIGIN}/api/aiometadata`, {
    method: "POST",
    headers,
    body: raw,
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("POST /api/aiometadata", () => {
  it("refuse une requête sans Origin ou depuis une autre origine (403)", async () => {
    const noOrigin = await POST(makeRequest({ password: "secret" }, { origin: null }));
    expect(noOrigin.status).toBe(403);

    const foreign = await POST(
      makeRequest({ password: "secret" }, { origin: "https://autre.example.org" }),
    );
    expect(foreign.status).toBe(403);
  });

  it("refuse un corps trop volumineux avec ou sans Content-Length (413)", async () => {
    const declared = await POST(
      makeRequest({ password: "secret" }, { contentLength: "99999" }),
    );
    expect(declared.status).toBe(413);

    const chunkedHuge = JSON.stringify({
      password: "secret",
      padding: "x".repeat(12 * 1024),
    });
    const actual = await POST(makeRequest(chunkedHuge));
    expect(actual.status).toBe(413);
  });

  it("refuse un mot de passe trop court ou une clé API hors bornes (400)", async () => {
    const shortPwd = await POST(makeRequest({ password: "123" }));
    expect(shortPwd.status).toBe(400);

    const hugeKey = await POST(
      makeRequest({ password: "secret", mdblistApiKey: "k".repeat(200) }),
    );
    expect(hugeKey.status).toBe(400);
  });

  it("extrait la clé TMDB v3 depuis un jeton v4, transmet à AIO Metadata et interdit la mise en cache", async () => {
    const v3Key = "0123456789abcdef0123456789abcdef";
    const jwtPayload = Buffer.from(JSON.stringify({ aud: v3Key })).toString("base64url");
    const v4Token = `eyJhbGciOiJIUzI1NiJ9.${jwtPayload}.signature`;

    const sentPayloads: Array<{
      config?: { apiKeys?: Record<string, string> };
      password?: string;
    }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
        sentPayloads.push(JSON.parse(String(init?.body ?? "{}")));
        return new Response(
          JSON.stringify({
            success: true,
            userUUID: "uuid-12345678",
            installUrl: "https://aiometadata.elfhosted.com/stremio/uuid-12345678/manifest.json",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }),
    );

    const res = await POST(
      makeRequest({
        password: "mon-mot-de-passe",
        tmdbApiKey: v4Token,
        tvdbApiKey: "tvdb-1",
        mdblistApiKey: "mdb-1",
      }),
    );

    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const data = (await res.json()) as { manifestUrl: string; userUUID: string };
    expect(data.manifestUrl).toBe(
      "https://aiometadata.elfhosted.com/stremio/uuid-12345678/manifest.json",
    );
    expect(sentPayloads[0]?.config?.apiKeys?.tmdb).toBe(v3Key);
    expect(sentPayloads[0]?.config?.apiKeys?.tvdb).toBe("tvdb-1");
    expect(sentPayloads[0]?.config?.apiKeys?.mdblist).toBe("mdb-1");
  });
});
