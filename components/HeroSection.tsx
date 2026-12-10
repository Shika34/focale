"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  Download,
  Layers,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Tv,
  Zap,
} from "lucide-react";
import { getStats } from "@/lib/nuvio-data";
import { NuvioConfiguratorModal } from "@/components/NuvioConfiguratorModal";
import { CollectionsUpdateModal } from "@/components/CollectionsUpdateModal";

const PUZZLE_PIECES = [
  {
    step: "01",
    name: "Nuvio",
    badge: "Gratuit",
    icon: Tv,
    description:
      "Le lecteur vidéo que vous installez sur votre TV, téléphone ou ordinateur. Moderne et synchronisé, mais vide et en anglais au départ.",
  },
  {
    step: "02",
    name: "Un débrideur",
    badge: "~2 à 3 €/mois",
    icon: Zap,
    description:
      "Un seul compte au choix (TorBox, AllDebrid, Real-Debrid ou Premiumize) pour lancer vos films et séries en 4K instantanément, sans attente.",
  },
  {
    step: "03",
    name: "Focale (ici)",
    badge: "Gratuit",
    icon: Sparkles,
    description:
      "L'assistant qui remplit et règle tout en un seul envoi : un écran d'accueil classé en français (Netflix, Prime, Disney+, genres, sagas…), audio VF, sous-titres forcés et sources prêtes à l'emploi.",
  },
] as const;

const DEVICES = [
  "Android TV & Google TV",
  "Fire TV",
  "LG webOS",
  "Samsung Tizen",
  "Android & iOS",
  "Windows · macOS · Linux",
];

export function HeroSection() {
  const stats = getStats();
  const [configModalOpen, setConfigModalOpen] = useState(false);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);

  return (
    <>
      <section className="mx-auto max-w-6xl px-5 pb-16 pt-12 sm:px-8 sm:pt-20">
        <div className="grid items-start gap-12 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-gold-500/30 bg-gold-500/10 px-3.5 py-1.5 text-xs font-medium text-gold-300">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>Configurateur français pour l&apos;application Nuvio</span>
            </div>

            <h1 className="display mt-6 text-[40px] leading-[1.05] text-mist-100 sm:text-[60px]">
              Tous vos films et séries,
              <br />
              réunis en VF et VOSTFR.
            </h1>

            <p className="mt-6 max-w-xl text-base leading-relaxed text-mist-300 sm:text-lg">
              <strong className="font-medium text-mist-100">Nuvio</strong> est un
              lecteur vidéo gratuit sur TV, mobile et ordinateur, mais il arrive
              vide et en anglais.{" "}
              <strong className="font-medium text-mist-100">Focale</strong> le
              configure pour vous en 4 étapes : un écran d&apos;accueil tout
              prêt en français ({stats.totalFolders} rubriques par plateformes,
              genres, chaînes et sagas), des sources VF/VOSTFR et l&apos;audio
              français activé partout.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <button
                type="button"
                onClick={() => setConfigModalOpen(true)}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg bg-gold-400 px-6 py-3.5 text-sm font-semibold text-ink transition-colors hover:bg-gold-300"
              >
                <span>Configurer mon Nuvio</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setUpdateModalOpen(true)}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg border border-gold-500/40 bg-ink-800/80 px-5 py-3.5 text-sm font-medium text-gold-200 transition-colors hover:border-gold-400 hover:bg-gold-950/30"
              >
                <RefreshCw className="h-4 w-4 text-gold-400" />
                <span>Déjà configuré : mettre à jour</span>
              </button>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-mist-400">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-sage-400" />
                <span>Sans compte Focale, aucune clé stockée</span>
              </span>
              <Link
                href="/tutoriel"
                className="inline-flex min-h-[36px] items-center text-mist-300 underline decoration-line underline-offset-4 transition-colors hover:text-gold-300"
              >
                Voir les tutoriels pas à pas
              </Link>
              <a
                href="/nuvio-collections-fr.json"
                download="nuvio-collections-fr.json"
                className="inline-flex min-h-[36px] items-center gap-1.5 text-mist-400 transition-colors hover:text-mist-200"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Collections (JSON)</span>
              </a>
            </div>
          </div>

          <aside className="lg:pt-1">
            <div className="cinema-card rounded-card p-6">
              <div className="flex items-center justify-between gap-3 border-b border-line pb-4">
                <div>
                  <p className="eyebrow">Comment tout s&apos;emboîte</p>
                  <p className="mt-1 text-sm font-medium text-mist-100">
                    Trois pièces simples, 5 minutes de mise en place
                  </p>
                </div>
                <Layers className="h-5 w-5 shrink-0 text-gold-400" />
              </div>

              <ol className="mt-4 divide-y divide-line">
                {PUZZLE_PIECES.map((piece) => {
                  const Icon = piece.icon;
                  return (
                    <li key={piece.step} className="flex gap-3.5 py-4 first:pt-1 last:pb-1">
                      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-ink-900 text-gold-400">
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-mist-100">
                            <span className="mr-1.5 font-mono text-xs text-gold-400">
                              {piece.step}
                            </span>
                            {piece.name}
                          </span>
                          <span className="rounded-full border border-line bg-ink-900 px-2.5 py-0.5 font-mono text-[11px] text-sage-300">
                            {piece.badge}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-mist-400">
                          {piece.description}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>

              <p className="mt-4 border-t border-line pt-4 text-xs leading-relaxed text-mist-400">
                Tout passe par l&apos;API officielle{" "}
                <code className="text-gold-300">api.nuvio.tv</code> : vous
                ouvrez ensuite Nuvio sur votre télévision et votre profil est
                déjà prêt.
              </p>
            </div>
          </aside>
        </div>

        <div className="mt-12 flex flex-wrap items-center justify-between gap-3 rounded-card border border-line/80 bg-ink-800/50 px-5 py-3.5 text-xs text-mist-400">
          <span className="eyebrow shrink-0">Compatible sur vos écrans</span>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-mist-300">
            {DEVICES.map((device) => (
              <span key={device} className="inline-flex items-center gap-2">
                <span className="h-1 w-1 rounded-full bg-gold-400/70" />
                <span>{device}</span>
              </span>
            ))}
          </div>
        </div>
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
    </>
  );
}
