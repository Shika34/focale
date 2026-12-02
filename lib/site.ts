/**
 * Identité du site. Un seul endroit à modifier pour rebrander.
 */
import collectionCounts from "./collection-counts.json";

/** Lien de parrainage TorBox utilisé par les tutoriels. */
export const TORBOX_REFERRAL_LINK = "https://torbox.app/subscription?referral=49a51e6d-dcf6-47ad-a98d-147f11c4268f";

export const SITE = {
  name: "Focale",
  wordmark: "FOCALE",
  /** Dépôt public : utilisé par les appels à mettre une étoile. */
  repo: "https://github.com/Shika34/focale",
  /** URL publique de production : sert de base aux URL absolues des métadonnées. */
  url: "https://focale-nuvio.vercel.app",
  tagline: "Le pack français pour Nuvio",
  description:
    `Focale prépare votre profil Nuvio en français : ${collectionCounts.collections} collections (${collectionCounts.folders} dossiers), configuration AIO Metadata créée automatiquement, Lumio, Torrentio, Comet et les addons français Loostream et UwU-FR, avec votre débrideur TorBox, AllDebrid, Real-Debrid ou Premiumize.`,
  keywords: [
    "Nuvio",
    "Stremio",
    "pack français",
    "collections françaises",
    "AIO Metadata",
    "Lumio",
    "TorBox",
    "AllDebrid",
    "Real-Debrid",
    "Premiumize",
    "Torrentio",
    "Comet",
    "StreamFusion",
    "Loostream",
    "UwU-FR",
  ],
} as const;
