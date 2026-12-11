"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Aperture, ArrowRight, Menu, RefreshCw, X } from "lucide-react";
import { useEffect, useState } from "react";
import { NuvioConfiguratorModal } from "@/components/NuvioConfiguratorModal";
import { CollectionsUpdateModal } from "@/components/CollectionsUpdateModal";
import collectionCounts from "@/lib/collection-counts.json";
import { SITE } from "@/lib/site";

const NAV_LINKS = [
  { name: "Accueil", href: "/" },
  { name: "Collections", href: "/collections", hint: String(collectionCounts.folders) },
  { name: "Tutoriels", href: "/tutoriel" },
];

export function Navbar() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [configModalOpen, setConfigModalOpen] = useState(false);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileMenuOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line/80 bg-ink/90 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <div className="flex h-16 items-center justify-between gap-4">
            <Link href="/" className="group flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-gold-500/30 bg-gold-500/10 transition-colors group-hover:border-gold-400/50">
                <Aperture
                  className="h-4 w-4 text-gold-400 transition-transform duration-500 group-hover:rotate-45"
                  strokeWidth={1.7}
                />
              </span>
              <span className="display text-[22px] leading-none tracking-wide text-mist-100">
                {SITE.wordmark}
              </span>
            </Link>

            <nav aria-label="Navigation principale" className="hidden items-center gap-1 md:flex">
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={isActive(link.href) ? "page" : undefined}
                  className={`relative rounded-lg px-3.5 py-2 text-sm transition-colors ${
                    isActive(link.href)
                      ? "bg-ink-700/90 text-mist-100"
                      : "text-mist-400 hover:bg-ink-800/70 hover:text-mist-100"
                  }`}
                >
                  {link.name}
                  {link.hint ? (
                    <span className="ml-1.5 font-mono text-[11px] text-mist-400">
                      {link.hint}
                    </span>
                  ) : null}
                </Link>
              ))}
            </nav>

            <div className="hidden items-center gap-2 md:flex">
              <button
                type="button"
                onClick={() => setUpdateModalOpen(true)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-medium text-mist-300 transition-colors hover:border-gold-500/40 hover:text-mist-100"
              >
                <RefreshCw className="h-3.5 w-3.5 text-gold-400" />
                <span>Mettre à jour</span>
              </button>
              <button
                type="button"
                onClick={() => setConfigModalOpen(true)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-gold-400 px-4 py-2 text-xs font-semibold text-ink transition-colors hover:bg-gold-300"
              >
                <span>Configurer mon Nuvio</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex md:hidden">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="flex h-11 w-11 items-center justify-center rounded-lg text-mist-300 hover:bg-ink-800 hover:text-mist-100"
                aria-label={mobileMenuOpen ? "Fermer le menu" : "Ouvrir le menu"}
                aria-expanded={mobileMenuOpen}
              >
                {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-line bg-ink px-5 pb-5 pt-3 md:hidden">
            <nav aria-label="Navigation mobile" className="flex flex-col">
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={isActive(link.href) ? "page" : undefined}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex min-h-[44px] items-center border-b border-line/60 py-3 text-sm ${
                    isActive(link.href) ? "text-gold-300 font-medium" : "text-mist-300"
                  }`}
                >
                  {link.name}
                  {link.hint ? (
                    <span className="ml-1.5 font-mono text-[11px] text-mist-400">{link.hint}</span>
                  ) : null}
                </Link>
              ))}
            </nav>
            <div className="mt-4 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setConfigModalOpen(true);
                }}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-gold-400 px-4 py-3 text-sm font-semibold text-ink"
              >
                <span>Configurer mon Nuvio</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setUpdateModalOpen(true);
                }}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-line bg-ink-800 px-4 py-3 text-sm font-medium text-mist-200"
              >
                <RefreshCw className="h-4 w-4 text-gold-400" />
                <span>Mettre à jour mon profil</span>
              </button>
            </div>
          </div>
        )}
      </header>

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
