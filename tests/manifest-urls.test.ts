import { describe, expect, it } from "vitest";

import {
  buildCometUrl,
  buildLoostreamUrl,
  buildLumioUrl,
  buildProvidedManifestUrl,
  buildStreamFusionUrl,
  buildSubSenseUrl,
  buildTorrentioUrl,
  buildUwuFrUrl,
  debridEntries,
  debridNames,
  debridUsableBy,
  upgradeCometManifestUrl,
} from "@/lib/manifest-urls";

/** Décode une config base64 UTF-8 prise dans le chemin d'un manifest. */
function decodePathConfig(url: string): Record<string, unknown> {
  const encoded = url.split("/").at(-2) ?? "";
  return JSON.parse(Buffer.from(encoded, "base64").toString("utf8")) as Record<string, unknown>;
}

const BOTH_KEYS = { torboxApiKey: "TB-KEY", alldebridApiKey: "AD-KEY" };
const ALL_KEYS = { ...BOTH_KEYS, realdebridApiKey: "RD-KEY", premiumizeApiKey: "PM-KEY" };

describe("debridEntries", () => {
  it("ne retient que les clés renseignées, dans l'ordre TorBox puis AllDebrid", () => {
    expect(debridEntries({})).toEqual([]);
    expect(debridEntries({ torboxApiKey: " tb " })).toEqual([{ id: "torbox", apiKey: "tb" }]);
    expect(debridEntries({ alldebridApiKey: "ad", torboxApiKey: "tb" })).toEqual([
      { id: "torbox", apiKey: "tb" },
      { id: "alldebrid", apiKey: "ad" },
    ]);
  });

  it("ignore les clés vides ou faites d'espaces", () => {
    expect(debridEntries({ torboxApiKey: "   ", alldebridApiKey: "" })).toEqual([]);
  });
});

describe("debridNames", () => {
  it("joint les noms français des débrideurs retenus", () => {
    expect(debridNames(BOTH_KEYS)).toBe("TorBox et AllDebrid");
    expect(debridNames({ torboxApiKey: "tb" })).toBe("TorBox");
    expect(debridNames({ alldebridApiKey: "ad" })).toBe("AllDebrid");
    expect(debridNames({})).toBe("");
  });

  it("sépare par des virgules et garde le « et » pour le dernier", () => {
    expect(debridNames(ALL_KEYS)).toBe("TorBox, AllDebrid, Real-Debrid et Premiumize");
    expect(debridNames({ realdebridApiKey: "RD-KEY" })).toBe("Real-Debrid");
    expect(debridNames({ premiumizeApiKey: "PM-KEY" })).toBe("Premiumize");
  });
});

describe("debridEntriesFor / debridUsableBy", () => {
  it("retient les quatre débrideurs dans l'ordre TorBox, AllDebrid, Real-Debrid, Premiumize", () => {
    expect(debridEntries(ALL_KEYS)).toEqual([
      { id: "torbox", apiKey: "TB-KEY" },
      { id: "alldebrid", apiKey: "AD-KEY" },
      { id: "realdebrid", apiKey: "RD-KEY" },
      { id: "premiumize", apiKey: "PM-KEY" },
    ]);
  });

  it("sait qu'UwU-FR ne lit que TorBox et AllDebrid", () => {
    expect(debridUsableBy({ premiumizeApiKey: "PM-KEY" }, "uwu-fr")).toBe(false);
    expect(debridUsableBy({ realdebridApiKey: "RD-KEY" }, "uwu-fr")).toBe(false);
    expect(debridUsableBy({ alldebridApiKey: "AD-KEY" }, "uwu-fr")).toBe(true);
    expect(debridUsableBy(BOTH_KEYS, "uwu-fr")).toBe(true);
    expect(debridUsableBy({}, "uwu-fr")).toBe(false);
  });
});

describe("buildSubSenseUrl", () => {
  it("plafonne les sous-titres à dix par langue, français d'abord", () => {
    const url = buildSubSenseUrl();
    const config = JSON.parse(
      decodeURIComponent(url.split("/").at(-2)?.split("-").slice(1).join("-") ?? ""),
    ) as { languages: string[]; maxSubtitles: number };

    expect(url.startsWith("https://subsense.nepiraw.com/")).toBe(true);
    expect(config).toEqual({ languages: ["fr", "en"], maxSubtitles: 10 });
  });

  it("garde une URL stable d'un appel à l'autre", () => {
    expect(buildSubSenseUrl()).toBe(buildSubSenseUrl());
  });
});

describe("buildTorrentioUrl", () => {
  it("porte les deux débrideurs en paramètres de requête", () => {
    const url = buildTorrentioUrl(BOTH_KEYS);
    expect(url).toBe(
      "https://torrentio.strem.fun/sort=qualityfilter|language=french,english|torbox=TB-KEY|alldebrid=AD-KEY/manifest.json",
    );
  });

  it("porte aussi realdebrid et premiumize, dans l'ordre attendu", () => {
    expect(buildTorrentioUrl(ALL_KEYS)).toBe(
      "https://torrentio.strem.fun/sort=qualityfilter|language=french,english|torbox=TB-KEY|alldebrid=AD-KEY|realdebrid=RD-KEY|premiumize=PM-KEY/manifest.json",
    );
  });

  it("reste valide sans débrideur (Torrentio installé sans clé)", () => {
    expect(buildTorrentioUrl({})).toBe(
      "https://torrentio.strem.fun/sort=qualityfilter|language=french,english/manifest.json",
    );
  });
});

describe("buildCometUrl", () => {
  it("encode le schéma de la page /configure avec les débrideurs renseignés", () => {
    const config = decodePathConfig(buildCometUrl(BOTH_KEYS));
    expect(config.debridServices).toEqual([
      { service: "torbox", apiKey: "TB-KEY" },
      { service: "alldebrid", apiKey: "AD-KEY" },
    ]);
    expect(config.languages).toEqual({
      required: [],
      allowed: [],
      exclude: [],
      preferred: ["fr"],
    });
  });

  it("n'annonce aucun débrideur quand aucune clé n'est saisie", () => {
    expect(decodePathConfig(buildCometUrl({})).debridServices).toEqual([]);
  });

  it("passe les identifiants realdebrid et premiumize attendus par Comet", () => {
    expect(decodePathConfig(buildCometUrl(ALL_KEYS)).debridServices).toEqual([
      { service: "torbox", apiKey: "TB-KEY" },
      { service: "alldebrid", apiKey: "AD-KEY" },
      { service: "realdebrid", apiKey: "RD-KEY" },
      { service: "premiumize", apiKey: "PM-KEY" },
    ]);
  });

  it("ne propose que des torrents en cache et remonte ceux du compte du débrideur", () => {
    const config = decodePathConfig(buildCometUrl({ torboxApiKey: "TB-KEY" }));
    // Un torrent hors cache laisse Nuvio charger sans fin.
    expect(config.cachedOnly).toBe(true);
    // Les fichiers ajoutés par l'utilisateur sur TorBox remontent aussi.
    expect(config.scrapeDebridAccountTorrents).toBe(true);
  });

  it("encode sans lever d'erreur si une clé contient un caractère UTF-8 hors Latin-1", () => {
    const url = buildCometUrl({ torboxApiKey: "TB-KEY-🎬" });
    expect(decodePathConfig(url).debridServices).toEqual([
      { service: "torbox", apiKey: "TB-KEY-🎬" },
    ]);
  });
});

describe("buildProvidedManifestUrl", () => {
  it("accepte une URL http(s) en la débarrassant des espaces", () => {
    expect(buildProvidedManifestUrl("  https://mylumio.tv/abc/manifest.json ")).toBe(
      "https://mylumio.tv/abc/manifest.json",
    );
    expect(buildProvidedManifestUrl("HTTP://exemple.fr/profil/manifest.json")).toBe(
      "HTTP://exemple.fr/profil/manifest.json",
    );
  });

  it("refuse un lien qui ne se termine pas par /manifest.json", () => {
    expect(buildProvidedManifestUrl("https://mylumio.tv/configure")).toBe("");
    expect(buildProvidedManifestUrl("https://mylumio.tv/")).toBe("");
    expect(buildProvidedManifestUrl("https://exemple.fr/m.json")).toBe("");
    expect(buildProvidedManifestUrl("https://exemple.fr/not-a-manifest.json")).toBe("");
    expect(buildProvidedManifestUrl("https://exemple.fr/manifest.json.html")).toBe("");
    expect(buildProvidedManifestUrl("https://")).toBe("");
    expect(buildLumioUrl("https://mylumio.tv/configure")).toBe("");
    expect(buildStreamFusionUrl("https://streamfusion.stremio-epsilon.ca/configure")).toBe("");
  });

  it("renvoie une chaîne vide pour une saisie absente ou non http(s)", () => {
    expect(buildProvidedManifestUrl()).toBe("");
    expect(buildProvidedManifestUrl("   ")).toBe("");
    expect(buildProvidedManifestUrl("mylumio.tv/abc")).toBe("");
    expect(buildProvidedManifestUrl("stremio://manifest")).toBe("");
  });

  it("sert Lumio et StreamFusion à l'identique", () => {
    expect(buildLumioUrl("https://mylumio.tv/1/manifest.json")).toBe(
      buildStreamFusionUrl("https://mylumio.tv/1/manifest.json"),
    );
    expect(buildLumioUrl("")).toBe("");
  });
});

describe("buildLoostreamUrl", () => {
  it("reprend les réglages par défaut de la page /configure", () => {
    const config = decodePathConfig(buildLoostreamUrl("TMDB-KEY", "Nuvio France FR"));
    expect(config).toEqual({
      tmdbKey: "TMDB-KEY",
      proxy: "direct",
      prefQuality: "1080p",
      langOrder: ["MULTI", "VF", "VOSTFR", "VO"],
      minStreams: 5,
      sortBy: "language",
      pseudo: "Nuvio France FR",
    });
  });

  it("retombe sur le pseudo « Focale » et encode les accents du pseudo", () => {
    expect(decodePathConfig(buildLoostreamUrl("K", "   ")).pseudo).toBe("Focale");
    expect(decodePathConfig(buildLoostreamUrl("K", "Cinéma Français")).pseudo).toBe(
      "Cinéma Français",
    );
  });

  it("renvoie une chaîne vide sans clé TMDB (prérequis de l'addon)", () => {
    expect(buildLoostreamUrl(undefined, "Profil")).toBe("");
    expect(buildLoostreamUrl("  ", "Profil")).toBe("");
  });
});

describe("buildUwuFrUrl", () => {
  it("préfère le premier débrideur saisi et ne demande que des sous-titres français", () => {
    const config = decodePathConfig(buildUwuFrUrl(BOTH_KEYS, "TMDB-KEY"));
    expect(config.debrid_preferred).toBe("torbox");
    expect(config.subs_languages).toEqual(["fre"]);
    expect(config.subs_limits).toEqual({ fre: 6 });
    expect(config.addon_host).toBe("uwu.creepso.com");
  });

  it("change de débrideur préféré quand seule la clé AllDebrid est fournie", () => {
    const config = decodePathConfig(buildUwuFrUrl({ alldebridApiKey: "AD-KEY" }, "TMDB-KEY"));
    expect(config.debrid_preferred).toBe("alldebrid");
    expect(config.torbox_key).toBeNull();
  });

  it("renvoie une chaîne vide sans clé TMDB ou sans débrideur", () => {
    expect(buildUwuFrUrl(BOTH_KEYS, "  ")).toBe("");
    expect(buildUwuFrUrl({}, "TMDB-KEY")).toBe("");
  });

  it("reste sans débrideur avec Real-Debrid ou Premiumize (UwU-FR ne les connaît pas)", () => {
    expect(buildUwuFrUrl({ realdebridApiKey: "RD-KEY" }, "TMDB-KEY")).toBe("");
    expect(buildUwuFrUrl({ premiumizeApiKey: "PM-KEY" }, "TMDB-KEY")).toBe("");
  });

  it("garde TorBox comme débrideur préféré même quand les quatre clés sont fournies", () => {
    expect(decodePathConfig(buildUwuFrUrl(ALL_KEYS, "TMDB-KEY")).debrid_preferred).toBe("torbox");
  });
});

describe("upgradeCometManifestUrl", () => {
  function encodeComet(config: Record<string, unknown>): string {
    return `https://comet.elfhosted.com/${Buffer.from(JSON.stringify(config)).toString("base64")}/manifest.json`;
  }

  it("met à jour un ancien Comet sans toucher aux clés de débrideurs existantes", () => {
    const oldUrl = encodeComet({
      cachedOnly: false,
      scrapeDebridAccountTorrents: false,
      debridServices: [
        { service: "torbox", apiKey: "TB-KEY" },
        { service: "alldebrid", apiKey: "AD-KEY" },
      ],
      languages: { required: [], allowed: [], exclude: [], preferred: ["fr"] },
    });

    const upgraded = upgradeCometManifestUrl(oldUrl);
    expect(upgraded).not.toBeNull();
    expect(upgraded).not.toBe(oldUrl);

    const nextConfig = decodePathConfig(upgraded!);
    expect(nextConfig.cachedOnly).toBe(true);
    expect(nextConfig.scrapeDebridAccountTorrents).toBe(true);
    expect(nextConfig.debridServices).toEqual([
      { service: "torbox", apiKey: "TB-KEY" },
      { service: "alldebrid", apiKey: "AD-KEY" },
    ]);
    expect(nextConfig.languages).toEqual({
      required: [],
      allowed: [],
      exclude: [],
      preferred: ["fr"],
    });
  });

  it("renvoie null si Comet est déjà à jour", () => {
    const upToDate = buildCometUrl(BOTH_KEYS);
    expect(upgradeCometManifestUrl(upToDate)).toBeNull();
  });

  it("renvoie null pour un Comet sans débrideur ou une autre URL", () => {
    expect(upgradeCometManifestUrl("https://comet.elfhosted.com/manifest.json")).toBeNull();
    expect(
      upgradeCometManifestUrl(
        encodeComet({ cachedOnly: false, scrapeDebridAccountTorrents: false, debridServices: [] }),
      ),
    ).toBeNull();
    expect(upgradeCometManifestUrl("https://torrentio.strem.fun/torbox=X/manifest.json")).toBeNull();
    expect(upgradeCometManifestUrl("https://comet.elfhosted.com/pas-du-base64!!!/manifest.json")).toBeNull();
  });
});
