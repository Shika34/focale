import { describe, expect, it } from "vitest";

import { NuvioApi } from "@/lib/nuvio-api";

/**
 * Composition du pack d'addons poussé dans Nuvio : les addons générés à partir
 * des clés de l'étape 2 n'apparaissent que lorsque leur prérequis est là, et
 * l'utilisateur peut les décocher.
 */

const NO_KEYS = {
  torboxApiKey: "",
  alldebridApiKey: "",
  tmdbApiKey: "",
  tvdbApiKey: "",
  mdblistApiKey: "",
};

function names(keys: Parameters<typeof NuvioApi.buildAddonsList>[0], manifests = {}) {
  return NuvioApi.buildAddonsList(keys, manifests).map((addon) => addon.name);
}

describe("NuvioApi.buildAddonsList", () => {
  it("garde toujours les addons essentiels du pack", () => {
    expect(names(NO_KEYS)).toEqual([
      "Cinemeta",
      "OpenSubtitles v3",
      "SubSense",
      "AIO Metadata",
      "Torrentio",
      "Comet",
    ]);
  });

  it("ajoute Loostream quand la clé TMDB est fournie", () => {
    const addons = names({ ...NO_KEYS, tmdbApiKey: "TMDB-KEY" });

    expect(addons).toContain("Loostream");
  });

  it("n'ajoute aucun addon à clé TMDB sans cette clé", () => {
    const addons = names(NO_KEYS);

    expect(addons).not.toContain("Loostream");
    expect(addons).not.toContain("UwU-FR");
  });

  it("n'inclut jamais Frenchio ni VF Trailer, même avec toutes les clés", () => {
    const addons = names(
      {
        ...NO_KEYS,
        tmdbApiKey: "K",
        torboxApiKey: "TB",
        alldebridApiKey: "AD",
        realdebridApiKey: "RD",
        premiumizeApiKey: "PM",
      },
      { loostream: true, uwuFr: true },
    );

    expect(addons).not.toContain("Frenchio");
    expect(addons).not.toContain("VF Trailer");
    expect(addons).toContain("Loostream");
    expect(addons).toContain("UwU-FR");
  });

  it("alimente Torrentio et Comet avec Real-Debrid et Premiumize", () => {
    const addons = NuvioApi.buildAddonsList({
      ...NO_KEYS,
      tmdbApiKey: "K",
      realdebridApiKey: "RD",
      premiumizeApiKey: "PM",
    });

    const torrentio = addons.find((addon) => addon.name === "Torrentio");
    expect(torrentio?.url).toContain("realdebrid=RD");
    expect(torrentio?.url).toContain("premiumize=PM");
  });

  it("retire Loostream quand il est décoché et n'ajoute UwU-FR que s'il est coché", () => {
    const keys = { ...NO_KEYS, tmdbApiKey: "K", torboxApiKey: "T" };

    expect(names(keys, { loostream: false, uwuFr: true })).toContain("UwU-FR");
    expect(names(keys, { loostream: false, uwuFr: true })).not.toContain("Loostream");
    expect(names(keys, { uwuFr: false })).not.toContain("UwU-FR");
  });

  it("ignore les liens Lumio ou StreamFusion qui ne pointent pas vers un manifest.json", () => {
    const addons = names(NO_KEYS, {
      lumioManifestUrl: "https://mylumio.tv/configure",
      streamFusionManifestUrl: "https://streamfusion.stremio-epsilon.ca/configure",
    });

    expect(addons).not.toContain("Lumio");
    expect(addons).not.toContain("StreamFusion");
  });

  it("reprend le nom du profil comme pseudo pour Loostream", () => {
    const [loostream] = NuvioApi.buildAddonsList(
      { ...NO_KEYS, tmdbApiKey: "K" },
      { profileName: "FOCALE" },
    ).filter((addon) => addon.name === "Loostream");

    const encoded = loostream.url.split("/").at(-2) ?? "";
    const config = JSON.parse(Buffer.from(encoded, "base64").toString("utf8")) as {
      pseudo: string;
      tmdbKey: string;
    };

    expect(config.pseudo).toBe("FOCALE");
    expect(config.tmdbKey).toBe("K");
  });
});
