import { describe, expect, it } from "vitest";

import {
  addonHost,
  addonsNeedingManifestUrl,
  effectiveDebridKey,
  effectiveProfileKeys,
  extractKeysFromInstalledAddons,
  extractProfileAddons,
  findInstalledAddonRow,
  findRetiredAddons,
  findUpgradableAddons,
  FOCALE_ADDONS,
  isAddonInstalled,
  neededKeys,
  resolveBingecatUrlForUpdate,
  RETIRED_ADDONS,
  splitFocaleAddons,
  storedDebridKey,
  storedProfileKeys,
  storedTmdbKey,
} from "@/lib/focale-addons";

const installedPack = [
  { name: "Cinemeta", url: "https://v3-cinemeta.strem.io/manifest.json" },
  { name: "OpenSubtitles v3", url: "https://opensubtitles-v3.strem.io/manifest.json" },
  { name: "SubSense", url: "https://subsense.nepiraw.com/focale01-x/manifest.json" },
  { name: "AIO Metadata", url: "https://aiometadata.elfhosted.com/mon-identifiant/manifest.json" },
  { name: "Torrentio", url: "https://torrentio.strem.fun/realdebrid=UNE_AUTRE_CLE|sort=quality/manifest.json" },
  { name: "Comet", url: "https://comet.elfhosted.com/ANCIENNE_CLE/manifest.json" },
  { name: "Lumio", url: "https://lumio.exemple.test/PROFIL/manifest.json" },
  { name: "Une extension perso", url: "https://exemple.test/manifest.json" },
];

describe("addonHost", () => {
  it("extrait l'hôte d'une URL de manifest", () => {
    expect(addonHost("https://torrentio.strem.fun/a/b/manifest.json")).toBe("torrentio.strem.fun");
    expect(addonHost("https://v3-cinemeta.strem.io/manifest.json")).toBe("v3-cinemeta.strem.io");
  });

  it("ignore la casse et une URL illisible", () => {
    expect(addonHost("HTTPS://Torrentio.Strem.Fun/manifest.json")).toBe("torrentio.strem.fun");
    expect(addonHost("pas une url")).toBe("");
  });
});

describe("isAddonInstalled", () => {
  const torrentio = FOCALE_ADDONS.find((addon) => addon.id === "torrentio")!;
  const loostream = FOCALE_ADDONS.find((addon) => addon.id === "loostream")!;
  const lumio = FOCALE_ADDONS.find((addon) => addon.id === "lumio")!;

  it("reconnaît un addon installé même avec une autre clé dans l'URL", () => {
    expect(isAddonInstalled(torrentio, installedPack)).toBe(true);
  });

  it("ne confond pas deux addons qui partagent la même instance ElfHosted", () => {
    expect(isAddonInstalled(loostream, installedPack)).toBe(false);
  });

  it("reconnaît Lumio sur son nom : son hôte dépend du compte de l'utilisateur", () => {
    expect(isAddonInstalled(lumio, installedPack)).toBe(true);
    expect(isAddonInstalled(lumio, [])).toBe(false);
  });

  it("reconnaît aussi Lumio, StreamFusion et Bingecat sur leur hôte connu même avec un nom personnalisé", () => {
    const streamfusion = FOCALE_ADDONS.find((addon) => addon.id === "streamfusion")!;
    const bingecat = FOCALE_ADDONS.find((addon) => addon.id === "bingecat")!;
    const renamed = [
      { name: "Lumio · Salon", url: "https://mylumio.tv/abc123/manifest.json" },
      { name: "StreamFusion | FR", url: "https://streamfusion.stremio-epsilon.ca/xyz/manifest.json" },
      { name: "AI Cat", url: "https://bingecat.com/stremio/uid-42/manifest.json" },
    ];

    expect(isAddonInstalled(lumio, renamed)).toBe(true);
    expect(isAddonInstalled(streamfusion, renamed)).toBe(true);
    expect(isAddonInstalled(bingecat, renamed)).toBe(true);
    expect(findInstalledAddonRow(lumio, renamed)?.url).toBe("https://mylumio.tv/abc123/manifest.json");
  });
});

describe("FOCALE_ADDONS", () => {
  it("ne propose plus Frenchio ni VF Trailer, retirés de leurs hébergeurs", () => {
    const ids = FOCALE_ADDONS.map((addon) => addon.id);
    const hosts = FOCALE_ADDONS.map((addon) => addon.host);

    expect(ids).not.toContain("frenchio");
    expect(ids).not.toContain("vf-trailer");
    expect(hosts).not.toContain("frenchio.elfhosted.com");
    expect(hosts).not.toContain("vf-trailer-off.vercel.app");
  });
});

describe("splitFocaleAddons", () => {
  it("sépare les addons du pack déjà en place de ceux qui manquent", () => {
    const { installed, missing } = splitFocaleAddons(installedPack);

    expect(installed.map((addon) => addon.id).sort()).toEqual(
      ["cinemeta", "comet", "lumio", "opensubtitles", "subsense", "torrentio"].sort(),
    );
    expect(missing.map((addon) => addon.id).sort()).toEqual(
      ["bingecat", "loostream", "streamfusion", "uwu-fr"].sort(),
    );
  });

  it("ne retient aucun addon installé sur un profil vide", () => {
    const { installed, missing } = splitFocaleAddons([]);

    expect(installed).toEqual([]);
    expect(missing.length).toBe(FOCALE_ADDONS.length);
  });

  it("ignore les addons qui ne viennent pas du pack", () => {
    const { installed, missing } = splitFocaleAddons([
      { name: "Extension perso", url: "https://exemple.test/manifest.json" },
    ]);

    expect(installed).toEqual([]);
    expect(missing.length).toBe(FOCALE_ADDONS.length);
  });
});

describe("neededKeys", () => {
  it("ne demande rien pour un addon sans clé", () => {
    expect(neededKeys(["cinemeta"])).toEqual({ debrid: false, tmdb: false });
  });

  it("rassemble les besoins de plusieurs addons cochés en une seule clé de chaque type", () => {
    expect(neededKeys(["torrentio", "loostream", "uwu-fr"])).toEqual({
      debrid: true,
      tmdb: true,
    });
  });

  it("distingue un besoin de débrideur d'un besoin de clé TMDB", () => {
    expect(neededKeys(["comet"])).toEqual({ debrid: true, tmdb: false });
    expect(neededKeys(["loostream"])).toEqual({ debrid: false, tmdb: true });
  });

  it("oublie les identifiants inconnus", () => {
    expect(neededKeys(["cinemeta", "addon-inconnu"])).toEqual({ debrid: false, tmdb: false });
  });
});

describe("addonsNeedingManifestUrl", () => {
  it("ne retient que les addons cochés dont le manifest vient de l'utilisateur", () => {
    expect(addonsNeedingManifestUrl(["lumio", "streamfusion", "cinemeta"]).map((addon) => addon.id)).toEqual([
      "lumio",
      "streamfusion",
    ]);
  });

  it("rend une liste vide quand aucun addon coché n'a besoin d'un lien", () => {
    expect(addonsNeedingManifestUrl(["torrentio", "loostream"])).toEqual([]);
  });

  it("donne la page du compte où copier le lien de manifest", () => {
    const [lumio, streamfusion] = addonsNeedingManifestUrl(["lumio", "streamfusion"]);

    expect(lumio.manifestLink?.url).toContain("mylumio.tv");
    expect(lumio.manifestLink?.label).toBe("Configurer mon profil Lumio");
    expect(streamfusion.manifestLink?.url).toContain("streamfusion");
    expect(streamfusion.manifestLink?.label).toBe("Ouvrir la configuration StreamFusion");
  });
});

describe("clés déjà enregistrées dans le profil", () => {
  const credentials = {
    tmdb: "cle-tmdb",
    "debrid:torbox": "cle-torbox",
    "debrid:realdebrid": "cle-real-debrid",
  };

  it("retrouve la clé TMDB du profil", () => {
    expect(storedTmdbKey(credentials)).toBe("cle-tmdb");
    expect(storedTmdbKey({})).toBe("");
  });

  it("retrouve la clé de débrideur stockée par Nuvio, avec son nom lisible", () => {
    expect(storedDebridKey(credentials)).toEqual({
      provider: "torbox",
      label: "TorBox",
      key: "cle-torbox",
    });
    expect(storedDebridKey({})).toBeNull();
  });

  it("ignore une clé vide", () => {
    expect(storedTmdbKey({ tmdb: "   " })).toBe("");
    expect(storedDebridKey({ "debrid:premiumize": "" })).toBeNull();
  });

  it("ne connaît pas AllDebrid, que Nuvio ne stocke pas", () => {
    expect(storedDebridKey({ "debrid:alldebrid": "cle-alldebrid" })).toBeNull();
  });
});

describe("findRetiredAddons", () => {
  it("détecte Frenchio et VF Trailer présents dans un profil sans toucher aux autres addons", () => {
    const addons = [
      ...installedPack,
      { name: "Frenchio", url: "https://frenchio.elfhosted.com/eyJ0bWRiX2tleSI6IngifQ==/manifest.json" },
      { name: "VF Trailer", url: "https://vf-trailer-off.vercel.app/eyJwc2V1ZG8iOiJmb2NhbGUifQ/manifest.json" },
    ];

    const retired = findRetiredAddons(addons);
    expect(retired.map((addon) => addon.id)).toEqual(["frenchio", "vf-trailer"]);
    expect(RETIRED_ADDONS.map((addon) => addon.host)).toEqual([
      "frenchio.elfhosted.com",
      "vf-trailer-off.vercel.app",
    ]);
  });

  it("renvoie une liste vide quand aucun addon retiré n'est installé", () => {
    expect(findRetiredAddons(installedPack)).toEqual([]);
  });
});

describe("findUpgradableAddons", () => {
  it("repère un ancien Comet à mettre à jour et ignore un Comet déjà à jour", () => {
    const oldComet = `https://comet.elfhosted.com/${Buffer.from(
      JSON.stringify({
        cachedOnly: false,
        scrapeDebridAccountTorrents: false,
        debridServices: [{ service: "torbox", apiKey: "TB-KEY" }],
      }),
    ).toString("base64")}/manifest.json`;
    const newComet = `https://comet.elfhosted.com/${Buffer.from(
      JSON.stringify({
        cachedOnly: true,
        scrapeDebridAccountTorrents: true,
        debridServices: [{ service: "torbox", apiKey: "TB-KEY" }],
      }),
    ).toString("base64")}/manifest.json`;

    const upgrades = findUpgradableAddons([
      { name: "Comet", url: oldComet },
      { name: "Extension perso", url: "https://exemple.test/manifest.json" },
    ]);
    expect(upgrades).toHaveLength(1);
    expect(upgrades[0]).toMatchObject({
      id: "comet",
      name: "Comet",
      oldUrl: oldComet,
    });
    expect(upgrades[0].newUrl).not.toBe(oldComet);

    expect(findUpgradableAddons([{ name: "Comet", url: newComet }])).toEqual([]);
  });
});

describe("extractProfileAddons", () => {
  it("reprend les liens personnalisés et options déjà en place sur un profil existant", () => {
    const extracted = extractProfileAddons([
      { name: "AIO Metadata", url: "https://aiometadata.elfhosted.com/stremio/abc-uuid/manifest.json" },
      { name: "Lumio · Salon", url: "https://mylumio.tv/token99/manifest.json" },
      { name: "StreamFusion", url: "https://streamfusion.stremio-epsilon.ca/u1/manifest.json" },
      { name: "AI Cat", url: "https://bingecat.com/stremio/bc-1/manifest.json" },
      { name: "Loostream", url: "https://loostream.nipva.com/cfg/manifest.json" },
      { name: "UwU-FR", url: "https://uwu.creepso.com/cfg/manifest.json" },
    ]);

    expect(extracted).toEqual({
      aioMetadataUrl: "https://aiometadata.elfhosted.com/stremio/abc-uuid/manifest.json",
      lumioManifestUrl: "https://mylumio.tv/token99/manifest.json",
      streamFusionManifestUrl: "https://streamfusion.stremio-epsilon.ca/u1/manifest.json",
      bingecatManifestUrl: "https://bingecat.com/stremio/bc-1/manifest.json",
      hasLoostream: true,
      hasUwuFr: true,
    });
  });

  it("ignore l'instance publique AIO Metadata sans UUID personnel", () => {
    const extracted = extractProfileAddons([
      { name: "AIO Metadata", url: "https://aiometadata.elfhosted.com/manifest.json" },
    ]);

    expect(extracted.aioMetadataUrl).toBe("");
    expect(extracted.hasLoostream).toBe(false);
    expect(extracted.hasUwuFr).toBe(false);
  });
});

describe("storedProfileKeys", () => {
  it("extrait toutes les clés stockées dans le profil en retirant les espaces", () => {
    expect(
      storedProfileKeys({
        tmdb: "  tmdb-1  ",
        mdblist: " mdb-2 ",
        "debrid:torbox": " tb-3 ",
        "debrid:realdebrid": "",
        "debrid:premiumize": "pm-4",
      }),
    ).toEqual({
      tmdbKey: "tmdb-1",
      mdblistKey: "mdb-2",
      torboxKey: "tb-3",
      realdebridKey: "",
      premiumizeKey: "pm-4",
    });
  });
});

describe("resolveBingecatUrlForUpdate", () => {
  const existing = [
    { name: "AI Cat", url: "https://bingecat.com/stremio/existing-id/manifest.json" },
  ];

  it("conserve l'URL Bingecat déjà installée si aucun nouveau lien n'est saisi", () => {
    expect(resolveBingecatUrlForUpdate("", existing)).toBe(
      "https://bingecat.com/stremio/existing-id/manifest.json",
    );
  });

  it("privilégie le nouveau lien saisi quand il est fourni", () => {
    expect(
      resolveBingecatUrlForUpdate("https://bingecat.com/stremio/new-id/manifest.json", existing),
    ).toBe("https://bingecat.com/stremio/new-id/manifest.json");
  });

  it("renvoie vide quand Bingecat n'est ni installé ni saisi", () => {
    expect(resolveBingecatUrlForUpdate("", installedPack)).toBe("");
  });
});

describe("extractKeysFromInstalledAddons / effectiveProfileKeys / effectiveDebridKey", () => {
  const cometB64 = Buffer.from(
    JSON.stringify({
      debridServices: [
        { service: "alldebrid", apiKey: "AD-FROM-COMET" },
        { service: "torbox", apiKey: "TB-FROM-COMET" },
      ],
    }),
  ).toString("base64");
  const loostreamB64 = Buffer.from(
    JSON.stringify({ tmdbKey: "tmdb-from-loostream", pseudo: "FOCALE" }),
  ).toString("base64");
  const uwuB64 = Buffer.from(
    JSON.stringify({
      alldebrid_key: "AD-FROM-UWU",
      torbox_key: null,
      tmdb_key: "tmdb-from-uwu",
    }),
  ).toString("base64");

  it("retrouve les clés AllDebrid, TorBox, Real-Debrid, Premiumize et TMDB encodées dans les manifests installés", () => {
    const extracted = extractKeysFromInstalledAddons([
      {
        name: "Torrentio",
        url: "https://torrentio.strem.fun/sort=qualityfilter|language=french,english|alldebrid=AD-FROM-TORRENTIO|realdebrid=RD-1|premiumize=PM-1/manifest.json",
      },
      { name: "Comet", url: `https://comet.elfhosted.com/${cometB64}/manifest.json` },
      { name: "Loostream", url: `https://loostream.nipva.com/${loostreamB64}/manifest.json` },
    ]);

    expect(extracted).toEqual({
      torboxKey: "TB-FROM-COMET",
      alldebridKey: "AD-FROM-TORRENTIO",
      realdebridKey: "RD-1",
      premiumizeKey: "PM-1",
      tmdbKey: "tmdb-from-loostream",
    });
  });

  it("sait aussi relire les clés depuis UwU-FR quand Loostream et Torrentio sont absents", () => {
    const extracted = extractKeysFromInstalledAddons([
      { name: "UwU-FR", url: `https://uwu.creepso.com/${uwuB64}/manifest.json` },
    ]);

    expect(extracted.alldebridKey).toBe("AD-FROM-UWU");
    expect(extracted.tmdbKey).toBe("tmdb-from-uwu");
  });

  it("fusionne les clés stockées dans Nuvio (prioritaires) avec celles lues dans les manifests (dont AllDebrid)", () => {
    const merged = effectiveProfileKeys(
      { tmdb: "tmdb-stored", mdblist: "mdb-stored", "debrid:torbox": "tb-stored" },
      [
        {
          name: "Torrentio",
          url: "https://torrentio.strem.fun/sort=qualityfilter|alldebrid=AD-ONLY|torbox=tb-old/manifest.json",
        },
        { name: "Loostream", url: `https://loostream.nipva.com/${loostreamB64}/manifest.json` },
      ],
    );

    expect(merged).toEqual({
      tmdbKey: "tmdb-stored",
      mdblistKey: "mdb-stored",
      torboxKey: "tb-stored",
      alldebridKey: "AD-ONLY",
      realdebridKey: "",
      premiumizeKey: "",
    });
  });

  it("retrouve AllDebrid pour la fenêtre de mise à jour quand le profil n'a aucune clé stockée côté Nuvio", () => {
    expect(
      effectiveDebridKey({}, [
        {
          name: "Torrentio",
          url: "https://torrentio.strem.fun/sort=qualityfilter|alldebrid=AD-LIVE/manifest.json",
        },
      ]),
    ).toEqual({
      provider: "alldebrid",
      label: "AllDebrid",
      key: "AD-LIVE",
    });
  });
});
