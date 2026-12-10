import Link from "next/link";
import type { Metadata } from "next";
import { ArrowUpRight, CheckCircle2, MinusCircle } from "lucide-react";
import { HeroSection } from "@/components/HeroSection";
import { DebridShowcase, HomeFaq, HomeFinalCta } from "@/components/HomeShowcase";
import collectionCounts from "@/lib/collection-counts.json";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

const SHOTS = [
  {
    src: "/images/Nuvio-capture1.webp",
    mobileSrc: "/images/Nuvio-capture1-800.webp",
    width: 1267,
    height: 671,
    title: "L'accueil de Nuvio",
    description:
      "Services de streaming, En vedette, Découvrir, Genres : les rangées créées automatiquement par votre profil Focale.",
    alt: "Accueil de Nuvio : barre latérale, rangées Services de streaming, En vedette, Découvrir et Genres.",
  },
  {
    src: "/images/Nuvio-capture2.webp",
    mobileSrc: "/images/Nuvio-capture2-800.webp",
    width: 1211,
    height: 579,
    title: "Des rayons classés par envie",
    description:
      "Humeurs et ambiances, sagas de films, studios, chaînes TV : tout est rangé par grandes catégories et rubriques, comme sur une plateforme de streaming.",
    alt: "Collections Nuvio : rangées Humeurs et ambiances, Basé sur et Collections de films.",
  },
];

const WITHOUT_FOCALE = [
  "Application vide au premier lancement : aucun catalogue ni source vidéo.",
  "Interface, fiches de films, pistes audio et sous-titres réglés en anglais par défaut.",
  "Addons à chercher, configurer et relier un par un sur plusieurs sites (1 à 2 heures).",
  "Aucun écran d'accueil organisé ni Top 10 France (Netflix, Prime, Disney+, Canal+, HBO Max).",
  "Risque d'empiler des addons hors ligne ou mal réglés qui tournent en chargement infini.",
];

const WITH_FOCALE = [
  `Un écran d'accueil complet en français : ${collectionCounts.collections} grandes catégories (plateformes, genres, chaînes, studios, sagas) regroupant ${collectionCounts.folders} rubriques et ${collectionCounts.sources.toLocaleString("fr-FR")} rangées de films et séries.`,
  "Français par défaut sur TV, mobile et ordinateur : fiches TMDB FR, audio VF prioritaire et sous-titres forcés.",
  "Addons configurés et pré-vérifiés automatiquement avec vos clés (AIO Metadata, Torrentio, Comet, SubSense, Loostream, UwU-FR).",
  "Support complet de vos profils Lumio, StreamFusion et Bingecat, plus accès natif à Bibliothèque → Cloud sur TorBox.",
  "Mise à jour en un clic des collections et nettoyage automatique des addons obsolètes, avec bouton « Annuler ».",
];

const NUVIO_POINTS = [
  {
    title: "Un lecteur libre, pas un abonnement caché",
    body: "Nuvio est une application gratuite et open source développée par NuvioMedia. Elle n'héberge aucun fichier : elle affiche simplement les catalogues et les sources que vous lui branchez.",
  },
  {
    title: "Un confort proche de vos plateformes",
    body: "Affiches, notes externes (IMDb, Rotten Tomatoes, Trakt), bandes-annonces, sous-titres français et reprise de lecture synchronisée entre le salon, le téléphone et l'ordinateur.",
  },
  {
    title: "Une configuration, tous vos écrans",
    body: "Votre profil vit sur votre compte Nuvio. Une fois configuré par Focale depuis cet écran, il suffit de vous connecter dans l'application sur votre TV : tout se synchronise tout seul.",
  },
];

const FOUR_STEPS = [
  {
    step: "01",
    title: "Compte Nuvio",
    body: "Saisissez vos identifiants Nuvio : vos profils existants s'affichent automatiquement pour en choisir un ou en créer un nouveau.",
  },
  {
    step: "02",
    title: "Vos clés",
    body: "Collez la clé de votre débrideur (1 seul suffit) et votre clé TMDB gratuite. Chaque champ dispose de son tutoriel pas à pas.",
  },
  {
    step: "03",
    title: "Vos addons",
    body: "AIO Metadata se crée en un clic ; ajoutez votre lien Lumio, StreamFusion ou Bingecat si vous les utilisez.",
  },
  {
    step: "04",
    title: "Envoi direct",
    body: "Vérifiez le récapitulatif et cliquez sur « Envoyer à Nuvio ». Ouvrez Nuvio sur votre télévision : tout est prêt.",
  },
];

const LUMIO_POINTS = [
  {
    title: "Un addon rapide, taillé pour la VF et la VOSTFR",
    body: "Lumio ne stocke rien : il branche votre débrideur (AllDebrid, TorBox ou Debrid-Link) sur Nuvio et trouve les meilleurs liens pré-indexés, triés selon vos langues préférées.",
  },
  {
    title: "Ce que votre profil Lumio décide",
    body: "Votre style de lecture (L'Essentiel, Zen, Cinéphile ou Nomade), l'affichage (Direct, Netflix, Compact ou Détaillé), le Mode discret et l'accès à « Ce que vous avez déjà » sur TorBox ou AllDebrid.",
  },
  {
    title: "Lien d'installation à copier à l'étape 3",
    body: "Sur mylumio.tv, dans Installation → Nuvio, copiez le « Lien d'installation » (/manifest.json) pour garder vos rubriques Focale intactes. Chaque réglage modifié ensuite chez Lumio s'applique aussitôt.",
  },
];

const SECTIONS = [
  {
    href: "/tutoriel",
    label: "Tutoriels",
    title: "Guides courts, étape par étape",
    description:
      "Classés par nécessité (indispensable, débrideur au choix, optionnel) : créez vos comptes et récupérez chaque clé sans vous perdre.",
    meta: "13 guides",
  },
  {
    href: "/collections",
    label: "Catalogue inclus",
    title: `${collectionCounts.folders} rubriques classées en français`,
    description:
      `Parcourez en avance les ${collectionCounts.collections} catégories (plateformes, chaînes, genres, humeurs, sagas) qui rempliront votre écran d'accueil Nuvio.`,
    meta: `${collectionCounts.folders} rubriques`,
  },
];

export default function HomePage() {
  return (
    <div>
      <HeroSection />

      <section className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="eyebrow">Aperçu dans votre salon</p>
            <h2 className="display mt-3 text-3xl leading-[1.08] text-mist-100 sm:text-[38px]">
              Nuvio une fois configuré par Focale
            </h2>
          </div>
          <Link
            href="/collections"
            className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-gold-300 underline decoration-line underline-offset-4 transition-colors hover:text-gold-200"
          >
            <span>Voir les {collectionCounts.folders} rubriques incluses</span>
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          {SHOTS.map((shot, index) => (
            <figure
              key={shot.src}
              className="group overflow-hidden rounded-card border border-line bg-ink-800 transition-colors hover:border-line-strong"
            >
              <picture>
                {/* Sous 768 px (téléphones), la capture s'affiche pleine largeur :
                    la variante 800 px suffit et pèse 4 à 5 fois moins lourd (33
                    et 56 Ko contre 171 et 229 Ko). À partir de 768 px, la
                    définition d'origine est conservée. */}
                <source media="(max-width: 767px)" srcSet={shot.mobileSrc} />
                <img
                  src={shot.src}
                  alt={shot.alt}
                  width={shot.width}
                  height={shot.height}
                  decoding="async"
                  loading={index === 0 ? "eager" : "lazy"}
                  fetchPriority={index === 0 ? "high" : undefined}
                  className="h-auto w-full border-b border-line"
                />
              </picture>
              <figcaption className="px-5 py-4">
                <div className="flex items-baseline gap-3">
                  <span className="font-mono text-xs text-gold-400">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <h3 className="display text-xl text-mist-100">{shot.title}</h3>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-mist-400">
                  {shot.description}
                </p>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="eyebrow">Pourquoi utiliser Focale</p>
            <h2 className="display mt-3 text-3xl leading-[1.08] text-mist-100 sm:text-[38px]">
              Ce que Focale change dans Nuvio
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-mist-400">
            Nuvio est l&apos;application que vous utilisez tous les jours. Focale
            est l&apos;outil qui vous évite des heures de réglages manuels en
            anglais.
          </p>
        </div>

        <div className="mt-8 grid gap-5 lg:grid-cols-2">
          <div className="rounded-card border border-line bg-ink-800/70 p-6 sm:p-7">
            <p className="eyebrow">Avant Focale</p>
            <h3 className="display mt-2 text-2xl text-mist-300">
              Nuvio tout seul
            </h3>
            <ul className="mt-5 space-y-3.5">
              {WITHOUT_FOCALE.map((item) => (
                <li key={item} className="flex items-start gap-3 text-sm leading-relaxed text-mist-400">
                  <MinusCircle className="mt-0.5 h-4 w-4 shrink-0 text-mist-500" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="cinema-card rounded-card border-gold-500/35 p-6 sm:p-7">
            <p className="eyebrow text-gold-300">Après Focale</p>
            <h3 className="display mt-2 text-2xl text-mist-100">
              Nuvio prêt à l&apos;emploi en français
            </h3>
            <ul className="mt-5 space-y-3.5">
              {WITH_FOCALE.map((item) => (
                <li key={item} className="flex items-start gap-3 text-sm leading-relaxed text-mist-200">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sage-400" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-6 grid gap-px overflow-hidden rounded-card border border-line bg-line lg:grid-cols-3">
          {NUVIO_POINTS.map((point, index) => (
            <article key={point.title} className="bg-ink-800 p-6">
              <span className="font-mono text-xs text-gold-400">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className="display mt-3 text-xl text-mist-100">
                {point.title}
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-mist-400">
                {point.body}
              </p>
            </article>
          ))}
        </div>

        <p className="mt-5 text-sm leading-relaxed text-mist-400">
          Nuvio s&apos;installe gratuitement depuis nuvio.tv ; le compte, lui,
          peut être créé directement par l&apos;assistant. Le{" "}
          <Link
            href="/tutoriel"
            className="text-mist-200 underline decoration-line underline-offset-4 transition-colors hover:text-gold-300"
          >
            premier tutoriel
          </Link>{" "}
          détaille l&apos;installation et la connexion sur chaque appareil.
        </p>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="eyebrow">Le parcours en 4 étapes</p>
            <h2 className="display mt-3 text-3xl leading-[1.08] text-mist-100 sm:text-[38px]">
              Comment se déroule la configuration
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-mist-400">
            Tout se fait dans une seule fenêtre guidée : aucune ligne de code,
            aucun fichier à éditer à la main.
          </p>
        </div>

        <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FOUR_STEPS.map((item) => (
            <li
              key={item.step}
              className="rounded-card border border-line bg-ink-800 p-5 flex flex-col justify-between gap-3"
            >
              <div>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-gold-500/30 bg-gold-500/10 font-mono text-xs font-semibold text-gold-300">
                  {item.step}
                </span>
                <h3 className="display mt-4 text-xl text-mist-100">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-mist-400">
                  {item.body}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section id="debrideurs" className="mx-auto max-w-6xl scroll-mt-24 px-5 pb-20 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="eyebrow">Le seul service payant (~2 à 3 €/mois)</p>
            <h2 className="display mt-3 text-3xl leading-[1.08] text-mist-100 sm:text-[38px]">
              Choisissez un débrideur
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-mist-400">
            Un seul compte suffit pour lire vos films et séries en 4K HDR sans
            mise en mémoire tampon. Comparez les services acceptés par Focale.
          </p>
        </div>

        <div className="mt-8">
          <DebridShowcase />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="eyebrow">Focale sur Lumio &amp; sources FR</p>
            <h2 className="display mt-3 text-3xl leading-[1.08] text-mist-100 sm:text-[38px]">
              Le français d&apos;abord
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-mist-400">
            En plus de Torrentio, Comet, Loostream et UwU-FR (configurés
            automatiquement), Focale intègre vos profils Lumio et StreamFusion.
          </p>
        </div>

        <div className="mt-8 grid gap-px overflow-hidden rounded-card border border-line bg-line lg:grid-cols-3">
          {LUMIO_POINTS.map((point, index) => (
            <article key={point.title} className="bg-ink-800 p-6">
              <span className="font-mono text-xs text-gold-400">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className="display mt-3 text-xl text-mist-100">
                {point.title}
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-mist-400">
                {point.body}
              </p>
            </article>
          ))}
        </div>

        <p className="mt-5 text-sm leading-relaxed text-mist-400">
          Le{" "}
          <Link
            href="/tutoriel#lumio"
            className="text-mist-200 underline decoration-line underline-offset-4 transition-colors hover:text-gold-300"
          >
            tutoriel Lumio
          </Link>{" "}
          reprend le parcours écran par écran ; le guide{" "}
          <Link
            href="/tutoriel#vostfr"
            className="text-mist-200 underline decoration-line underline-offset-4 transition-colors hover:text-gold-300"
          >
            VF + VOSTFR
          </Link>{" "}
          montre où régler vos langues, et le{" "}
          <Link
            href="/tutoriel#streamfusion"
            className="text-mist-200 underline decoration-line underline-offset-4 transition-colors hover:text-gold-300"
          >
            tutoriel StreamFusion
          </Link>{" "}
          indique les réglages recommandés pour éviter les chargements infinis.
        </p>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="eyebrow">Questions fréquentes</p>
            <h2 className="display mt-3 text-3xl leading-[1.08] text-mist-100 sm:text-[38px]">
              L&apos;essentiel avant de vous lancer
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-mist-400">
            Coût, confidentialité, appareils compatibles et sécurité sur un
            compte déjà configuré.
          </p>
        </div>

        <div className="mt-8">
          <HomeFaq />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-16 sm:px-8">
        <p className="eyebrow">Explorer le site</p>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {SECTIONS.map((section) => (
            <Link
              key={section.href}
              href={section.href}
              className="group flex flex-col justify-between gap-6 rounded-card border border-line bg-ink-800 p-6 transition-colors hover:border-gold-500/40 hover:bg-ink-700"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="eyebrow">{section.label}</span>
                  <span className="rounded-full border border-line bg-ink-900 px-2.5 py-0.5 font-mono text-[11px] text-mist-300">
                    {section.meta}
                  </span>
                </div>
                <h2 className="display mt-4 text-2xl text-mist-100">
                  {section.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-mist-400">
                  {section.description}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-gold-300 transition-colors group-hover:text-gold-200">
                <span>Ouvrir</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-6 sm:px-8">
        <HomeFinalCta />
      </section>
    </div>
  );
}
