"use client";

import { useState } from "react";
import { ArrowUpRight, ArrowRight } from "lucide-react";
import { TorboxPromoBanner } from "@/components/TorboxPromoBanner";
import { AlldebridPromoBanner } from "@/components/AlldebridPromoBanner";
import { NuvioConfiguratorModal } from "@/components/NuvioConfiguratorModal";
import { CollectionsUpdateModal } from "@/components/CollectionsUpdateModal";
import { PROVIDER_GUIDES, type ProviderGuide } from "@/lib/provider-guides";

const NUVIO_TUTORIAL: ProviderGuide = {
  question: "Avez-vous déjà un compte Nuvio ?",
  steps: [
    {
      title: "Installer Nuvio",
      detail:
        "Installez l'application Nuvio sur votre téléviseur, votre box, votre smartphone ou votre navigateur.",
    },
    {
      title: "Choisir vos identifiants",
      detail:
        "L'assistant crée le compte pour vous : il suffit d'indiquer l'email et le mot de passe que vous voulez utiliser sur Nuvio.",
    },
    {
      title: "Se connecter sur l'appareil",
      detail:
        "Ouvrez Nuvio, connectez-vous avec ces identifiants, puis sélectionnez le profil créé par l'assistant.",
    },
  ],
  signupUrl: "https://nuvio.tv",
  signupLabel: "Ouvrir Nuvio",
  keyUrl: "https://nuvio.tv",
  keyLabel: "Voir Nuvio",
  note: "Aucune inscription préalable n'est nécessaire : si le compte n'existe pas encore, il est créé au moment de l'envoi.",
};

const TRAKT_TUTORIAL: ProviderGuide = {
  question: "Avez-vous déjà un compte Trakt ?",
  steps: [
    {
      title: "Créer un compte Trakt",
      detail:
        "Ouvrez trakt.tv et choisissez « Join Trakt » : l'inscription est gratuite (email, Google, Apple ou X). Trakt est un carnet de suivi (il n'héberge aucun film ni aucune série) et son usage dans Nuvio ne demande aucune clé API, contrairement à TMDB, TheTVDB ou MDBList.",
    },
    {
      title: "Ouvrir l'intégration Trakt",
      detail:
        "Dans Nuvio, ouvrez Réglages → Intégrations → Trakt, puis lancez la connexion. Nuvio affiche un code ou une page d'autorisation Trakt.",
    },
    {
      title: "Autoriser Nuvio",
      detail:
        "Connectez-vous à Trakt si besoin, puis validez l'autorisation : Nuvio apparaît dans vos applications connectées et le statut affiche votre pseudo Trakt.",
    },
    {
      title: "Choisir la source de progression",
      detail:
        "Si vous gardez « Nuvio Sync » comme source de progression, Nuvio reste maître de votre avancement et continue d'envoyer en arrière-plan ce que vous regardez vers Trakt : les deux fonctionnent ensemble.",
    },
    {
      title: "Surveiller vos applications connectées",
      detail:
        "Ouvrez Trakt → votre avatar → Settings → Apps → Connected Apps (lien ci-dessous) : Trakt y liste les applications tierces autorisées et vous prévient lorsque la limite du compte gratuit est atteinte. Si la place est prise, retirez une application inutilisée avant de rebrancher Nuvio.",
    },
    {
      title: "Ce que Trakt ne fait pas",
      detail: "Trois choses à garder en tête :",
      bullets: [
        "Trakt ne fournit ni catalogue ni fichier : vos collections francophones restent alimentées par TMDB et par les listes Trakt publiques déjà incluses dans le pack.",
        "Trakt ne remplace pas votre profil Nuvio : il suit ce que vous regardez, il ne configure rien.",
        "Déconnecter Nuvio côté Trakt oblige à une nouvelle autorisation, qui compte comme une nouvelle connexion.",
      ],
    },
  ],
  signupUrl: "https://app.trakt.tv/",
  signupLabel: "Créer mon compte Trakt",
  keyUrl: "https://app.trakt.tv/settings/apps/connected",
  keyLabel: "Ouvrir mes applications connectées",
  note: "Facultatif, et hors assistant : l'assistant ne vous demandera jamais rien pour Trakt, parce que Nuvio l'intègre nativement. Depuis août 2026, Trakt réserve la création d'une application API à ses membres VIP (environ 5 $ par mois), inutile d'y passer : c'est Nuvio qui porte l'intégration, pas ce site.",
};

const BINGECAT_TUTORIAL: ProviderGuide = {
  question: "Voulez-vous des rangées « Pour vous » ?",
  steps: [
    {
      title: "Créer un compte Bingecat",
      detail:
        "Ouvrez bingecat.com et créez un compte gratuit. Bingecat calcule ses recommandations à partir de l'historique du compte : plus vous marquez de titres comme vus, plus les rangées se remplissent.",
    },
    {
      title: "Configurer l'addon",
      detail:
        "Dans Bingecat, ouvrez la configuration de l'addon et activez les rangées personnelles (recommandations, « parce que vous avez regardé », nouveautés, listes). Chaque rangée activée devient une ligne du dossier « Pour vous ».",
    },
    {
      title: "Copier le lien de manifest",
      detail:
        "Une fois la configuration enregistrée, Bingecat affiche un lien de manifest propre à votre compte, de la forme https://bingecat.com/stremio/<identifiant>/manifest.json. Copiez-le en entier.",
    },
    {
      title: "Coller le lien dans Focale",
      detail:
        "À l'étape 3 de l'assistant, collez-le dans le champ Bingecat. Le même champ existe dans « Mettre à jour mes collections et addons » pour un profil déjà configuré. Le lien reste dans votre navigateur : il sert à lire vos catalogues et à installer l'addon dans le profil.",
    },
    {
      title: "Ce que ça change",
      detail: "Trois points à connaître :",
      bullets: [
        "Le dossier « Pour vous » n'apparaît que si ce lien est fourni : sans lui, la section est retirée du profil plutôt que de rester vide.",
        "Focale retient quatre paires de rangées film et série, dans l'ordre de votre manifest Bingecat.",
      ],
    },
    {
      title: "Si les rangées restent vides",
      detail:
        "Bingecat a besoin d'un historique pour recommander : marquez quelques films ou séries comme vus dans Nuvio, puis relancez l'application. Une rangée alimentée par une liste vide reste vide, c'est normal.",
    },
  ],
  signupUrl: "https://bingecat.com/",
  signupLabel: "Créer mon compte Bingecat",
  keyUrl: "https://bingecat.com/",
  keyLabel: "Ouvrir ma configuration Bingecat",
  note: "Facultatif : sans compte Bingecat, le pack fonctionne à l'identique, sans le dossier « Pour vous ». Bingecat est un service tiers gratuit, indépendant de Nuvio et de Focale.",
};

const VOSTFR_TUTORIAL: ProviderGuide = {
  question: "Avez-vous activé le VOSTFR dans votre profil Lumio ?",
  steps: [
    {
      title: "Ouvrir votre profil Lumio",
      detail:
        "Sur mylumio.tv/configure, choisissez votre profil sur l'écran « Qui regarde ? » (ou connectez-vous sans mot de passe avec Google, Discord ou votre e-mail pour retrouver vos profils sur tous vos appareils).",
    },
    {
      title: "Ouvrir le menu → Lecture → Son et langues",
      detail:
        "Ouvrez le menu en haut à gauche, allez dans « Lecture » puis cliquez sur « Son et langues » (vous pouvez aussi taper « langues » dans la barre « Rechercher un réglage »).",
    },
    {
      title: "Ajouter le VOSTFR à côté du Français",
      detail:
        "Sous « Langues des films et séries », cliquez sur « + VOSTFR » pour l'ajouter à côté de « Français ». Les cinq choix sont Français, Multi (plusieurs pistes dans le même fichier), VFQ, VOSTFR et Anglais ; cliquer sur une langue déjà active la retire, et il en reste toujours au moins une. L'option « Seulement les langues vérifiées » évite les faux tags.",
    },
    {
      title: "Fixer l'ordre de priorité",
      detail:
        "Les langues retenues apparaissent sous forme de pastilles ordonnées. Glissez-déposez (ou utilisez les flèches au clavier) pour placer votre langue préférée en première position (le VOSTFR, si c'est votre habitude) : les autres langues gardées restent acceptées, simplement classées après.",
    },
    {
      title: "Régler les animés séparément",
      detail:
        "Juste en dessous, « Langues des animés » a sa propre liste : VOSTFR, Français, VO japonaise et Multi. Le réglage des films et séries ne s'y applique pas : sur les animés, le VOSTFR est placé en tête par défaut.",
    },
    {
      title: "Ajuster le classement et les options utiles (facultatif)",
      detail:
        "Dans les autres rubriques du menu « Lecture », quatre réglages méritent un coup d'œil :",
      bullets: [
        "Classement → « Ce qui passe en premier » : choisissez « Votre langue » pour faire remonter votre langue préférée avant le reste, ou gardez « Meilleure qualité » (« Le plus léger d'abord » et « Le plus lourd d'abord » sont aussi disponibles).",
        "Général → « Ce que vous avez déjà » : activez cette case pour afficher en avant vos fichiers déjà présents sur votre TorBox ou votre AllDebrid.",
        "Général → « Mode discret » : masque les messages « aucune source trouvée » pour garder la liste des liens propre dans Nuvio.",
        "Filtres → « Masquer ce qui n'est pas encore sorti » : décochez cette case si vous regardez des avant-premières.",
      ],
    },
    {
      title: "Enregistrement automatique",
      detail:
        "Chaque changement est enregistré automatiquement par Lumio. Votre lien d'installation ne change pas : rien à réinstaller dans Nuvio, l'adresse déjà configurée reste la bonne.",
    },
    {
      title: "Ce que ce réglage ne fait pas",
      detail: "Trois choses à garder en tête :",
      bullets: [
        "Il ne crée aucun sous-titre : le VOSTFR désigne les fichiers en version originale accompagnés de sous-titres français. Garder les deux langues laisse les deux familles de fichiers remonter, l'ordre des pastilles décidant seulement laquelle arrive en tête.",
        "Il ne remplace pas les addons de sous-titres du pack (OpenSubtitles v3 et SubSense), qui ajoutent des sous-titres externes à n'importe quel fichier, quelles que soient les langues choisies ici.",
        "« Français » couvre les fichiers VF, VFF, VFI et TRUEFRENCH ; « Multi » ceux qui contiennent plusieurs pistes dans le même fichier ; la VFQ (version québécoise) reste un choix à part.",
      ],
    },
  ],
  signupUrl: "https://mylumio.tv/configure",
  signupLabel: "Ouvrir Lumio",
  keyUrl: "https://mylumio.tv/configure",
  keyLabel: "Ouvrir la configuration Lumio",
  note: "Réglage de profil, hors assistant : l'assistant ne coche aucune langue à votre place, il installe le lien du profil Lumio que vous avez créé (voir le tutoriel Profil Lumio). Le choix des langues se fait une fois chez Lumio et vaut immédiatement pour toutes vos recherches dans Nuvio.",
};

type TutorialImportance = "essential" | "choice" | "recommended" | "optional";

type TutorialGroupId = "start" | "debrid" | "sources" | "optional";

interface TutorialEntry {
  key: string;
  label: string;
  shortLabel?: string;
  importance: TutorialImportance;
  group: TutorialGroupId;
  guide: ProviderGuide;
}

const IMPORTANCE_STYLES: Record<
  TutorialImportance,
  { label: string; className: string }
> = {
  essential: {
    label: "Indispensable",
    className: "border-gold-500/40 bg-gold-500/15 text-gold-300",
  },
  choice: {
    label: "1 seul au choix",
    className: "border-sage-500/35 bg-sage-500/10 text-sage-300",
  },
  recommended: {
    label: "Recommandé",
    className: "border-gold-500/30 bg-gold-500/10 text-gold-200",
  },
  optional: {
    label: "Optionnel",
    className: "border-line bg-ink-900 text-mist-400",
  },
};

const TUTORIAL_GROUPS: readonly {
  id: TutorialGroupId;
  title: string;
  hint: string;
}[] = [
  { id: "start", title: "1. Démarrer", hint: "Application et compte" },
  {
    id: "debrid",
    title: "2. Choisir un débrideur",
    hint: "Un seul compte suffit parmi les quatre",
  },
  {
    id: "sources",
    title: "3. Métadonnées et sources VF",
    hint: "Affiches, notes et préférences de langue",
  },
  {
    id: "optional",
    title: "4. Bonus facultatifs",
    hint: "À activer seulement si vous les utilisez",
  },
];

const TUTORIALS: TutorialEntry[] = [
  {
    key: "nuvio",
    label: "Compte Nuvio",
    importance: "essential",
    group: "start",
    guide: NUVIO_TUTORIAL,
  },
  {
    key: "torbox",
    label: "Débrideur TorBox",
    importance: "choice",
    group: "debrid",
    guide: PROVIDER_GUIDES.torbox,
  },
  {
    key: "alldebrid",
    label: "Débrideur AllDebrid",
    importance: "choice",
    group: "debrid",
    guide: PROVIDER_GUIDES.alldebrid,
  },
  {
    key: "realdebrid",
    label: "Débrideur Real-Debrid",
    importance: "choice",
    group: "debrid",
    guide: PROVIDER_GUIDES.realdebrid,
  },
  {
    key: "premiumize",
    label: "Débrideur Premiumize",
    importance: "choice",
    group: "debrid",
    guide: PROVIDER_GUIDES.premiumize,
  },
  {
    key: "tmdb",
    label: "Clé TMDB",
    importance: "recommended",
    group: "sources",
    guide: PROVIDER_GUIDES.tmdb,
  },
  {
    key: "tvdb",
    label: "Clé TheTVDB",
    importance: "optional",
    group: "sources",
    guide: PROVIDER_GUIDES.tvdb,
  },
  {
    key: "mdblist",
    label: "Clé MDBList",
    importance: "optional",
    group: "sources",
    guide: PROVIDER_GUIDES.mdblist,
  },
  {
    key: "lumio",
    label: "Profil Lumio",
    importance: "recommended",
    group: "sources",
    guide: PROVIDER_GUIDES.lumio,
  },
  {
    key: "vostfr",
    label: "VF + VOSTFR (Lumio)",
    importance: "optional",
    group: "sources",
    guide: VOSTFR_TUTORIAL,
  },
  {
    key: "streamfusion",
    label: "StreamFusion",
    importance: "optional",
    group: "optional",
    guide: PROVIDER_GUIDES.streamfusion,
  },
  {
    key: "trakt",
    label: "Suivi Trakt",
    importance: "optional",
    group: "optional",
    guide: TRAKT_TUTORIAL,
  },
  {
    key: "bingecat",
    label: "Recommandations Bingecat",
    shortLabel: "Bingecat (Pour vous)",
    importance: "optional",
    group: "optional",
    guide: BINGECAT_TUTORIAL,
  },
];

export function TutorialGuide() {
  const [configModalOpen, setConfigModalOpen] = useState(false);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);

  return (
    <div className="mx-auto max-w-5xl px-5 py-14 sm:px-8 sm:py-20">
      <header className="max-w-3xl">
        <p className="eyebrow">Tutoriels pas à pas</p>
        <h1 className="display mt-4 text-4xl leading-[1.08] text-mist-100 sm:text-[52px]">
          Seulement 3 à 4 guides pour démarrer, le reste est optionnel.
        </h1>
        <p className="mt-5 text-base leading-relaxed text-mist-300">
          Vous n&apos;avez pas à suivre les treize sections ci-dessous : pour un
          profil complet en français, il suffit du{" "}
          <strong className="font-medium text-mist-100">compte Nuvio</strong>,
          d&apos;<strong className="font-medium text-mist-100">un seul débrideur</strong>{" "}
          (TorBox ou AllDebrid), de la{" "}
          <strong className="font-medium text-mist-100">clé TMDB gratuite</strong>{" "}
          et de <strong className="font-medium text-mist-100">Lumio</strong>.
          Tout le reste (Loostream, UwU-FR, Torrentio, Comet, AIO Metadata) est
          configuré automatiquement par l&apos;assistant.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setConfigModalOpen(true)}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-gold-400 px-5 py-3 text-sm font-semibold text-ink transition-colors hover:bg-gold-300"
          >
            <span>Configurer mon Nuvio</span>
            <ArrowRight className="h-4 w-4" />
          </button>
          <a
            href="#torbox"
            className="inline-flex min-h-[46px] items-center gap-2 rounded-lg border border-line bg-ink-800/80 px-5 py-3 text-sm text-mist-200 transition-colors hover:border-gold-500/40 hover:text-mist-100"
          >
            Commencer par TorBox
          </a>
        </div>
      </header>

      <nav
        aria-label="Sommaire des tutoriels"
        className="cinema-card mt-10 rounded-card p-5 sm:p-6"
      >
        <p className="eyebrow">Aller directement au bon guide</p>
        <div className="mt-4 grid gap-5 md:grid-cols-2">
          {TUTORIAL_GROUPS.map((group) => {
            const entries = TUTORIALS.map((entry, idx) => ({ entry, idx })).filter(
              ({ entry }) => entry.group === group.id,
            );
            return (
              <div key={group.id} className="space-y-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-mist-100">{group.title}</span>
                  <span className="text-[11px] text-mist-400">{group.hint}</span>
                </div>
                <ol className="space-y-1.5">
                  {entries.map(({ entry, idx }) => {
                    const badge = IMPORTANCE_STYLES[entry.importance];
                    return (
                      <li key={entry.key}>
                        <a
                          href={`#${entry.key}`}
                          className="flex min-h-[44px] items-center justify-between gap-2 rounded-lg border border-line/70 bg-ink-900/60 px-3 py-2 text-sm text-mist-300 transition-colors hover:border-gold-500/40 hover:text-mist-100"
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <span className="font-mono text-xs text-gold-400 shrink-0">
                              {String(idx + 1).padStart(2, "0")}
                            </span>
                            <span className="truncate">{entry.shortLabel ?? entry.label}</span>
                          </span>
                          <span
                            className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                        </a>
                      </li>
                    );
                  })}
                </ol>
              </div>
            );
          })}
        </div>
      </nav>

      <div className="mt-14 space-y-8">
        {TUTORIALS.map(({ key, label, importance, guide }, index) => {
          const badge = IMPORTANCE_STYLES[importance];
          return (
            <section
              key={key}
              id={key}
              className="scroll-mt-24 rounded-card border border-line bg-ink-800/55 p-5 sm:p-7"
            >
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-gold-500/30 bg-gold-500/10 font-mono text-xs text-gold-300">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h2 className="display text-2xl text-mist-100 sm:text-3xl">{label}</h2>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${badge.className}`}
                >
                  {badge.label}
                </span>
                <span className="rule hidden flex-1 sm:block" />
              </div>

            <ol className="mt-6 space-y-5 border-l border-line pl-6">
              {guide.steps.map((step) => (
                <li key={step.title} className="relative">
                  <span className="absolute -left-[27px] top-2 h-1.5 w-1.5 rounded-full bg-gold-400" />
                  <h3 className="text-sm font-semibold text-mist-100">{step.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-mist-400 wrap-anywhere">
                    {step.detail}
                  </p>
                  {step.bullets ? (
                    <ul className="mt-2 space-y-1.5">
                      {step.bullets.map((bullet) => (
                        <li
                          key={bullet}
                          className="flex gap-2 text-sm leading-relaxed text-mist-400"
                        >
                          <span className="text-mist-600">·</span>
                          <span className="wrap-anywhere">{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ol>

            {key === "torbox" ? (
              <div className="mt-8">
                <TorboxPromoBanner />
              </div>
            ) : null}

            {key === "alldebrid" ? (
              <div className="mt-8">
                <AlldebridPromoBanner />
              </div>
            ) : null}

            {key !== "alldebrid" ? (
              <p className="mt-6 border-l-2 border-gold-700/60 pl-4 text-sm leading-relaxed text-mist-400">
                {guide.note}
              </p>
            ) : null}

            <div className="mt-5 flex flex-wrap gap-3">
              <a
                href={guide.signupUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-gold-500/35 bg-gold-500/10 px-4 py-2.5 text-sm font-medium text-gold-300 transition-colors hover:border-gold-400/60 hover:text-gold-200"
              >
                {guide.signupLabel}
                <ArrowUpRight className="h-4 w-4 shrink-0" />
              </a>
              {guide.keyUrl !== guide.signupUrl ? (
                <a
                  href={guide.keyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-line px-4 py-2.5 text-sm text-mist-300 transition-colors hover:border-mist-600 hover:text-mist-100"
                >
                  {guide.keyLabel}
                  <ArrowUpRight className="h-4 w-4 shrink-0" />
                </a>
              ) : null}
            </div>
          </section>
          );
        })}
      </div>

      <section className="cinema-card mt-16 rounded-card p-6 sm:p-8">
        <h2 className="display text-3xl text-mist-100">
          Vous avez vos clés ? Laissez l&apos;assistant tout brancher.
        </h2>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-mist-300">
          Compte Nuvio, clé de débrideur (TorBox, AllDebrid, Real-Debrid ou
          Premiumize), clés de métadonnées, lien Lumio : l&apos;assistant
          installe les collections francophones, crée votre configuration AIO
          Metadata, ajoute Torrentio et Comet avec votre débrideur, et configure
          pour vous les addons français Loostream et UwU-FR.
        </p>
        <button
          type="button"
          onClick={() => setConfigModalOpen(true)}
          className="mt-6 inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-gold-400 px-5 py-3 text-sm font-semibold text-ink transition-colors hover:bg-gold-300"
        >
          <span>Configurer mon Nuvio</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </section>

      <NuvioConfiguratorModal
        isOpen={configModalOpen}
        onClose={() => setConfigModalOpen(false)}
        onSwitchToUpdate={() => {
          setConfigModalOpen(false);
          setUpdateModalOpen(true);
        }}
      />
      <CollectionsUpdateModal
        isOpen={updateModalOpen}
        onClose={() => setUpdateModalOpen(false)}
      />
    </div>
  );
}
