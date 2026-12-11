"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ChevronDown,
  ExternalLink,
  Info,
  RefreshCw,
} from "lucide-react";
import { TorboxPromoBanner } from "@/components/TorboxPromoBanner";
import { AlldebridPromoBanner } from "@/components/AlldebridPromoBanner";
import { NuvioConfiguratorModal } from "@/components/NuvioConfiguratorModal";
import { CollectionsUpdateModal } from "@/components/CollectionsUpdateModal";

type DebridTab = "torbox" | "alldebrid" | "others";

const DEBRID_TABS: readonly {
  id: DebridTab;
  label: string;
  hint: string;
}[] = [
  { id: "torbox", label: "TorBox", hint: "~2,40 $/mois · Cloud natif Nuvio" },
  { id: "alldebrid", label: "AllDebrid", hint: "2,99 €/mois · essai 7 j" },
  { id: "others", label: "Real-Debrid & Premiumize", hint: "Aussi pris en charge" },
];

/**
 * Sélecteur interactif des débrideurs sur l'accueil : affiche TorBox, AllDebrid
 * ou les autres services compatibles dans un seul espace compact au lieu
 * d'empiler deux écrans entiers de tarifs.
 */
export function DebridShowcase() {
  const [activeTab, setActiveTab] = useState<DebridTab>("torbox");

  return (
    <div className="space-y-5">
      <div
        role="tablist"
        aria-label="Choisir un débrideur à découvrir"
        className="grid gap-2.5 sm:grid-cols-3"
      >
        {DEBRID_TABS.map((tab, tabIndex) => {
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              id={`home-debrid-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`home-debrid-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(event) => {
                if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
                event.preventDefault();
                const delta = event.key === "ArrowRight" ? 1 : -1;
                const next =
                  DEBRID_TABS[(tabIndex + delta + DEBRID_TABS.length) % DEBRID_TABS.length];
                setActiveTab(next.id);
                document.getElementById(`home-debrid-tab-${next.id}`)?.focus();
              }}
              className={`min-h-[56px] rounded-card border px-4 py-3 text-left transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-gold-400/70 ${
                selected
                  ? "border-gold-400/70 bg-gold-500/10 text-mist-100"
                  : "border-line bg-ink-800/80 text-mist-300 hover:border-line-strong hover:text-mist-100"
              }`}
            >
              <span className="block text-sm font-semibold">{tab.label}</span>
              <span
                className={`mt-0.5 block text-xs ${
                  selected ? "text-gold-300" : "text-mist-400"
                }`}
              >
                {tab.hint}
              </span>
            </button>
          );
        })}
      </div>

      {activeTab === "torbox" && (
        <div
          id="home-debrid-panel-torbox"
          role="tabpanel"
          aria-labelledby="home-debrid-tab-torbox"
        >
          <TorboxPromoBanner />
        </div>
      )}

      {activeTab === "alldebrid" && (
        <div
          id="home-debrid-panel-alldebrid"
          role="tabpanel"
          aria-labelledby="home-debrid-tab-alldebrid"
        >
          <AlldebridPromoBanner />
        </div>
      )}

      {activeTab === "others" && (
        <div
          id="home-debrid-panel-others"
          role="tabpanel"
          aria-labelledby="home-debrid-tab-others"
          className="grid gap-4 md:grid-cols-2"
        >
          <article className="rounded-card border border-line bg-ink-800 p-6 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <span className="eyebrow">Débrideur historique</span>
              <h3 className="display text-2xl text-mist-100">Real-Debrid</h3>
              <p className="text-sm leading-relaxed text-mist-300">
                Déjà abonné à Real-Debrid ? Votre jeton privé fonctionne dans
                l&apos;assistant Focale pour configurer Torrentio et Comet.
              </p>
              <div className="flex gap-2.5 rounded-xl border border-gold-500/30 bg-gold-950/20 p-3.5 text-xs leading-relaxed text-mist-300">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-gold-400" />
                <span>
                  Attention pour les sources francophones : StreamFusion déconseille
                  désormais Real-Debrid et UwU-FR ne le prend pas en charge. Si vous
                  débutez, TorBox ou AllDebrid sont plus adaptés à la VF.
                </span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <a
                href="https://real-debrid.com/apitoken"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-line bg-ink-700 px-4 py-2.5 text-xs font-medium text-mist-200 transition-colors hover:bg-ink-600"
              >
                <span>Mes jetons Real-Debrid</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <Link
                href="/tutoriel#realdebrid"
                className="inline-flex min-h-[44px] items-center text-xs font-medium text-gold-300 underline decoration-line underline-offset-4 hover:text-gold-200"
              >
                Voir le tutoriel
              </Link>
            </div>
          </article>

          <article className="rounded-card border border-line bg-ink-800 p-6 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <span className="eyebrow">Intégration native Nuvio</span>
              <h3 className="display text-2xl text-mist-100">Premiumize</h3>
              <p className="text-sm leading-relaxed text-mist-300">
                Nuvio intègre Premiumize nativement dans ses services connectés,
                comme TorBox. L&apos;assistant dépose votre clé dans le profil et
                règle Torrentio et Comet.
              </p>
              <p className="text-xs leading-relaxed text-mist-400">
                Votre clé Premiumize peut être testée directement dans
                l&apos;assistant à l&apos;étape 2 avant d&apos;envoyer la
                configuration.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <a
                href="https://www.premiumize.me/account"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-line bg-ink-700 px-4 py-2.5 text-xs font-medium text-mist-200 transition-colors hover:bg-ink-600"
              >
                <span>Mon compte Premiumize</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <Link
                href="/tutoriel#premiumize"
                className="inline-flex min-h-[44px] items-center text-xs font-medium text-gold-300 underline decoration-line underline-offset-4 hover:text-gold-200"
              >
                Voir le tutoriel
              </Link>
            </div>
          </article>
        </div>
      )}
    </div>
  );
}

const FAQ_ITEMS: readonly { question: string; answer: string }[] = [
  {
    question: "Combien ça coûte vraiment ?",
    answer:
      "Focale et l'application Nuvio sont 100 % gratuits. Le seul service payant est le débrideur (TorBox, AllDebrid, Real-Debrid ou Premiumize) : comptez environ 2 à 3 €/mois selon la formule choisie, sans matériel supplémentaire ni VPN nécessaire.",
  },
  {
    question: "Pourquoi ne pas simplement installer Nuvio tout seul ?",
    answer:
      "À l'installation, Nuvio est une coquille vide en anglais : aucun catalogue francophone, aucune source vidéo, et les sous-titres/pistes audio restent en anglais. Tout configurer à la main prend souvent une à deux heures. Focale fait ce travail en une seule fois et le maintient à jour.",
  },
  {
    question: "Mes mots de passe et mes clés API sont-ils enregistrés sur ce site ?",
    answer:
      "Non. Focale n'a ni compte utilisateur ni base de données. Vos identifiants Nuvio et vos clés restent dans votre navigateur pendant la configuration et sont transmis uniquement aux services concernés (api.nuvio.tv, AIO Metadata ou les manifests des addons).",
  },
  {
    question: "Sur quels appareils puis-je utiliser mon profil Nuvio ?",
    answer:
      "Une fois le profil envoyé par Focale, il se synchronise automatiquement sur tous vos écrans avec le même compte Nuvio : téléviseurs Android TV, Google TV, Fire TV, LG webOS, Samsung Tizen, smartphones Android et iOS, ainsi que Windows, macOS et Linux.",
  },
  {
    question: "Et si j'ai déjà un profil Nuvio configuré ?",
    answer:
      "À l'étape 1, Focale affiche automatiquement les profils existants de votre compte : vous pouvez en choisir un ou créer un profil séparé (« FOCALE »). Une sauvegarde de vos anciens addons est aussi proposée avec un bouton « Annuler » en fin d'envoi.",
  },
];

/** Questions fréquentes en accordéon sobre, accessibles au clavier. */
export function HomeFaq() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="divide-y divide-line overflow-hidden rounded-card border border-line bg-ink-800">
      {FAQ_ITEMS.map((item, index) => {
        const isOpen = openIndex === index;
        const panelId = `home-faq-panel-${index}`;
        const buttonId = `home-faq-btn-${index}`;
        return (
          <div key={item.question}>
            <button
              id={buttonId}
              type="button"
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => setOpenIndex(isOpen ? null : index)}
              className="flex min-h-[56px] w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-ink-700/60 sm:px-6"
            >
              <span className="text-sm font-semibold text-mist-100 sm:text-base">
                {item.question}
              </span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-gold-400 transition-transform duration-200 ${
                  isOpen ? "rotate-180" : ""
                }`}
              />
            </button>
            {isOpen && (
              <div
                id={panelId}
                role="region"
                aria-labelledby={buttonId}
                className="px-5 pb-5 text-sm leading-relaxed text-mist-300 sm:px-6"
              >
                {item.answer}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Bandeau d'appel à l'action final ouvrant directement les deux assistants. */
export function HomeFinalCta() {
  const [configOpen, setConfigOpen] = useState(false);
  const [updateOpen, setUpdateOpen] = useState(false);

  return (
    <>
      <div className="cinema-card rounded-card p-6 sm:p-10">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <p className="eyebrow">Prêt en 5 minutes</p>
            <h2 className="display mt-3 text-3xl leading-[1.08] text-mist-100 sm:text-[40px]">
              Passez d&apos;un Nuvio vide à tous vos films et séries en VF et VOSTFR.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-mist-300">
              L&apos;assistant vous guide étape par étape, avec un tutoriel intégré
              à chaque question si vous n&apos;avez pas encore de compte.
            </p>
          </div>
          <div className="flex flex-col gap-2.5 sm:flex-row lg:shrink-0">
            <button
              type="button"
              onClick={() => setConfigOpen(true)}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg bg-gold-400 px-6 py-3 text-sm font-semibold text-ink transition-colors hover:bg-gold-300"
            >
              <span>Configurer mon Nuvio</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setUpdateOpen(true)}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg border border-line bg-ink-800 px-5 py-3 text-sm font-medium text-mist-200 transition-colors hover:border-gold-500/40 hover:text-mist-100"
            >
              <RefreshCw className="h-4 w-4 text-gold-400" />
              <span>Mettre à jour un profil</span>
            </button>
          </div>
        </div>
      </div>

      <NuvioConfiguratorModal
        isOpen={configOpen}
        onClose={() => setConfigOpen(false)}
        onSwitchToUpdate={() => {
          setConfigOpen(false);
          setUpdateOpen(true);
        }}
      />
      <CollectionsUpdateModal isOpen={updateOpen} onClose={() => setUpdateOpen(false)} />
    </>
  );
}
