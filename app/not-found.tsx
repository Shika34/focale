import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, BookOpen, Layers } from "lucide-react";

export const metadata: Metadata = {
  title: "Page introuvable | Focale",
  robots: { index: false, follow: false },
};

export default function NotFoundPage() {
  return (
    <section className="mx-auto flex max-w-3xl flex-1 items-center px-5 py-20 sm:px-8">
      <div className="cinema-card w-full rounded-card p-7 sm:p-10">
        <p className="eyebrow text-gold-300">Erreur 404</p>
        <h1 className="display mt-3 text-4xl leading-[1.08] text-mist-100 sm:text-[48px]">
          Cette page n&apos;existe pas ou a été déplacée.
        </h1>
        <p className="mt-4 max-w-xl text-sm leading-relaxed text-mist-300 sm:text-base">
          Toute la configuration Nuvio (création, clés API, addons et mise à jour d&apos;un
          profil existant) se lance désormais directement depuis l&apos;accueil ou la barre de
          navigation.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-gold-400 px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-gold-300"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Retour à l&apos;accueil</span>
          </Link>
          <Link
            href="/collections"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-line bg-ink-800 px-4 py-2.5 text-sm font-medium text-mist-200 transition-colors hover:border-gold-500/40 hover:text-mist-100"
          >
            <Layers className="h-4 w-4 text-gold-400" />
            <span>Voir les rubriques incluses</span>
          </Link>
          <Link
            href="/tutoriel"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-line bg-ink-800 px-4 py-2.5 text-sm font-medium text-mist-200 transition-colors hover:border-gold-500/40 hover:text-mist-100"
          >
            <BookOpen className="h-4 w-4 text-gold-400" />
            <span>Ouvrir les tutoriels</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
