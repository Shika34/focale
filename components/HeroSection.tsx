"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Download, RefreshCw } from "lucide-react";
import { getStats } from "@/lib/nuvio-data";
import { NuvioConfiguratorModal } from "@/components/NuvioConfiguratorModal";
import { CollectionsUpdateModal } from "@/components/CollectionsUpdateModal";

export function HeroSection() {
  const stats = getStats();
  const [configModalOpen, setConfigModalOpen] = useState(false);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);

  const facts = [
    { label: "Collections francophones", value: String(stats.totalCollections) },
    { label: "Dossiers inclus", value: String(stats.totalFolders) },
    { label: "Clés API prises en charge", value: "7" },
    { label: "Débrideurs", value: "TorBox · AllDebrid · Real-Debrid · Premiumize" },
    { label: "Étapes dans l'assistant", value: "4" },
  ];

  return (
    <>
      <section className="mx-auto max-w-6xl px-5 pb-16 pt-16 sm:px-8 sm:pt-24">
        <div className="grid gap-14 lg:grid-cols-[1.15fr_0.85fr] lg:gap-20">
          <div>
            <p className="eyebrow eyebrow-lg">
              Focale&nbsp;: l&apos;assistant de configuration Nuvio · en français
            </p>
            <h1 className="display mt-5 text-[40px] leading-[1.06] text-mist-100 sm:text-[62px]">
              Votre cinéma en VF,
              <br />
              prêt en quatre étapes.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-mist-300">
              L&apos;assistant vous guide pas à pas, une question à la fois :
              votre compte Nuvio, votre débrideur (TorBox, AllDebrid,
              Real-Debrid ou Premiumize), vos clés de métadonnées, votre lien
              Lumio. Il se charge du reste et branche dans votre profil Nuvio
              vos 18 collections francophones, AIO Metadata, Lumio, Torrentio et
              Comet.
            </p>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-mist-400">
              Nuvio est gratuit : seul un débrideur coûte environ 2 à 3 €/mois.
              Lancez l&apos;assistant ci-dessous pour une première installation,
              ou utilisez le bouton de mise à jour si votre profil Focale est
              déjà en place.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-3">
              <button
                onClick={() => setConfigModalOpen(true)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-gold-400 px-6 py-3.5 text-sm font-semibold text-ink transition-colors hover:bg-gold-300"
              >
                Configurer mon Nuvio
                <ArrowRight className="h-4 w-4" />
              </button>
              <Link
                href="/tutoriel"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-line px-6 py-3.5 text-sm text-mist-200 transition-colors hover:border-mist-600 hover:text-mist-100"
              >
                Voir les tutoriels
              </Link>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
              <button
                type="button"
                onClick={() => setUpdateModalOpen(true)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-gold-500/40 px-4 py-2.5 text-xs font-semibold text-gold-300 transition-colors hover:border-gold-400 hover:bg-gold-950/40 hover:text-gold-200"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Déjà configuré : mettre à jour mon profil
              </button>
              <a
                href="/nuvio-collections-fr.json"
                download="nuvio-collections-fr.json"
                className="inline-flex min-h-[44px] items-center gap-1.5 text-xs text-mist-400 transition-colors hover:text-mist-200"
              >
                <Download className="h-3.5 w-3.5" />
                Télécharger la liste des collections (JSON)
              </a>
            </div>
          </div>

          <aside className="lg:pt-3">
            <div className="rounded-card border border-line bg-ink-800/70 p-6">
              <p className="eyebrow">Ce que fait l&apos;assistant</p>
              <dl className="mt-4 divide-y divide-line">
                {facts.map((fact) => (
                  <div
                    key={fact.label}
                    className="flex items-baseline justify-between gap-4 py-3"
                  >
                    <dt className="text-sm text-mist-400">{fact.label}</dt>
                    <dd className="font-mono text-sm text-mist-100">{fact.value}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-5 text-xs leading-relaxed text-mist-500">
                Collections et addons sont installés dans votre profil Nuvio via
                son API officielle. Vos clés ne servent qu&apos;aux services
                concernés (Nuvio, AIO Metadata, Torrentio, Comet) et ne sont
                pas conservées ici.
              </p>
            </div>
          </aside>
        </div>
      </section>

      <NuvioConfiguratorModal
        isOpen={configModalOpen}
        onClose={() => setConfigModalOpen(false)}
      />

      <CollectionsUpdateModal
        isOpen={updateModalOpen}
        onClose={() => setUpdateModalOpen(false)}
      />
    </>
  );
}
