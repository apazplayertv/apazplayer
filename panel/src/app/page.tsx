import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  ExternalLink,
  Gamepad2,
  KeyRound,
  Laptop,
  Lock,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tv,
  Users,
  Wifi,
  Zap,
} from "lucide-react";
import { BrandHeader } from "@/components/BrandHeader";

const FAQ_ITEMS = [
  {
    q: "ApazPlayer fournit-il des chaînes TV ou des abonnements IPTV ?",
    a: "Non. ApazPlayer est exclusivement un lecteur multimédia logiciel. L'activation débloque uniquement l'application sur votre appareil ; vous ajoutez librement vos propres playlists M3U ou comptes Xtream.",
  },
  {
    q: "Comment fonctionne l'essai gratuit de 14 jours ?",
    a: "Dès la première ouverture d'ApazPlayer sur votre TV, PS5 ou PC, vous profitez de 14 jours complets sans carte bancaire. Vous pouvez activer votre licence quand vous le souhaitez, dès le 1er jour ou à la fin de l'essai.",
  },
  {
    q: "Comment envoyer mes playlists sans tout taper à la télécommande ?",
    a: "Scannez le QR Code affiché dans ApazPlayer (ou saisissez votre Adresse MAC + Device Key sur le Portail Client). Vous collez votre lien M3U ou vos identifiants Xtream depuis votre téléphone : tout est chiffré (AES-256) et synchronisé sur votre écran.",
  },
  {
    q: "Que se passe-t-il si je change de télévision ou de boîtier ?",
    a: "Une licence est liée à l'adresse MAC de l'appareil. En cas de changement d'équipement, nos revendeurs et notre support peuvent transférer votre licence active (et vos playlists) vers votre nouvelle MAC.",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen">
      <BrandHeader
        rightSlot={
          <a
            href="https://apazplayer.com"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-full border border-[#7dede5]/30 bg-[#7dede5]/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#c8f4ff] transition hover:bg-[#7dede5]/20 hover:text-white sm:gap-1.5 sm:px-3.5 sm:text-xs"
          >
            <span className="hidden sm:inline">Télécharger l&apos;app</span>
            <span className="sm:hidden">App</span>
            <ExternalLink className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
          </a>
        }
      />

      <main className="mx-auto max-w-6xl px-4 pb-24 pt-12 sm:px-6">
        {/* HERO SPLIT + VECTOR-SHARP INTERACTIVE PRODUCT WIDGET */}
        <section className="grid items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#7dede5]/35 bg-[#7dede5]/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.15em] text-[#7dede5] shadow-[0_0_25px_-6px_rgba(125,237,229,0.55)]">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[#7dede5]" />
              14 jours d&apos;essai gratuit inclus
            </div>
            <h1 className="text-4xl font-extrabold leading-[1.06] tracking-tight text-white sm:text-5xl">
              Activez <span className="grad-text">ApazPlayer</span> et gérez vos écrans en un clic.
            </h1>
            <p className="mt-5 text-base leading-relaxed text-[#8e9bb5]">
              Connectez-vous avec l&apos;<strong>adresse MAC</strong> et la{" "}
              <strong>Device Key</strong> affichées sur votre TV, PS5 ou PC. Envoyez vos playlists
              M3U / Xtream depuis votre téléphone et débloquez votre licence en un paiement unique.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                href="/portal"
                className="btn-apaz inline-flex items-center gap-2 rounded-full px-6 py-3.5 text-sm"
              >
                <Tv className="h-4 w-4" />
                Activer mon appareil (MAC + Key)
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#tarifs"
                className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-5 py-3.5 text-sm font-semibold text-white transition hover:border-[#7dede5]/40 hover:bg-white/10"
              >
                <CreditCard className="h-4 w-4 text-[#7dede5]" />
                Voir les tarifs
              </a>
            </div>

            <div className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-xs text-[#c5d9e8]">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#7dede5]" /> Paiement unique Stripe
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#7dede5]" /> Déblocage instantané
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#7dede5]" /> Chiffrement AES-256
              </span>
            </div>
          </div>

          {/* Crisp Vector Live Device Preview Widget (Stripe / Linear style) */}
          <div className="relative overflow-hidden rounded-[32px] p-1 lg:col-span-6">
            <div
              className="pointer-events-none absolute inset-0 rounded-[32px] bg-gradient-to-tr from-[#4870f4]/25 via-[#40baff]/20 to-[#7dede5]/25 blur-2xl"
              aria-hidden="true"
            />
            <div className="glass-card animate-float-slow relative rounded-[26px] border-white/15 p-5 shadow-[0_40px_100px_-25px_rgba(0,0,0,0.9)] sm:p-7">
              {/* Top chrome bar */}
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div className="flex items-center gap-2.5">
                  <img src="/apaz-bird.svg" alt="" className="h-6 w-7" />
                  <span className="text-sm font-bold text-white">Appareil connecté</span>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-400/12 px-3 py-1 text-[11px] font-bold text-emerald-300">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300" />
                  Licence active
                </span>
              </div>

              {/* MAC + Device Key crisp boxes */}
              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-white/10 bg-[#040915]/90 p-3.5">
                  <div className="text-[10px] font-semibold uppercase tracking-widest text-[#8e9bb5]">
                    Adresse MAC
                  </div>
                  <div className="mac-mono mt-1.5 text-sm font-bold text-[#c8f4ff] sm:text-base">
                    A4:7F:2C:91:0B:E3
                  </div>
                </div>
                <div className="rounded-2xl border border-white/10 bg-[#040915]/90 p-3.5">
                  <div className="text-[10px] font-semibold uppercase tracking-widest text-[#8e9bb5]">
                    Device Key
                  </div>
                  <div className="mac-mono mt-1.5 text-sm font-bold text-[#7dede5] sm:text-base">
                    482 917
                  </div>
                </div>
              </div>

              {/* Trial / License progress bar */}
              <div className="mt-4 rounded-2xl border border-[#40baff]/20 bg-[#40baff]/[0.06] p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-white">Essai gratuit 14 jours</span>
                  <span className="font-bold text-[#7dede5]">Activé en 2 secondes</span>
                </div>
                <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full w-full rounded-full bg-gradient-to-r from-[#c8f4ff] via-[#7dede5] to-[#4870f4]" />
                </div>
              </div>

              {/* Synced playlists mini rows */}
              <div className="mt-4 space-y-2">
                <div className="flex items-center justify-between rounded-xl border border-white/8 bg-white/[0.03] px-3.5 py-2.5 text-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="rounded-md bg-[#40baff]/15 px-2 py-0.5 text-[10px] font-bold uppercase text-[#7dede5]">
                      XTREAM
                    </span>
                    <span className="font-medium text-white">Salon Principal</span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300">
                    <Lock className="h-3 w-3" /> Chiffré AES-256
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-white/8 bg-white/[0.03] px-3.5 py-2.5 text-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="rounded-md bg-[#4870f4]/20 px-2 py-0.5 text-[10px] font-bold uppercase text-[#c8f4ff]">
                      M3U
                    </span>
                    <span className="font-medium text-white">Playlist TV &amp; VOD</span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] text-[#7dede5]">
                    <Wifi className="h-3 w-3" /> Synchronisé
                  </span>
                </div>
              </div>

              {/* Quick action footer inside card */}
              <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4">
                <span className="text-[11px] text-[#8e9bb5]">
                  Signature Ed25519 · Grâce hors-ligne 72h
                </span>
                <Link
                  href="/portal"
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#7dede5] transition hover:translate-x-0.5"
                >
                  Ouvrir le portail <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* COMPATIBLE PLATFORMS PILLS */}
        <section className="mt-14 flex flex-wrap items-center justify-center gap-3">
          {[
            { label: "Windows & macOS", icon: Laptop, color: "text-[#40baff] bg-[#40baff]/12 border-[#40baff]/25" },
            { label: "Android TV & Google TV", icon: Tv, color: "text-[#7dede5] bg-[#7dede5]/12 border-[#7dede5]/25" },
            { label: "PlayStation 5", icon: Gamepad2, color: "text-[#88a8ff] bg-[#4870f4]/15 border-[#4870f4]/30" },
            { label: "Samsung Tizen", icon: Sparkles, color: "text-[#c8f4ff] bg-white/8 border-white/15" },
            { label: "LG webOS", icon: Smartphone, color: "text-emerald-300 bg-emerald-400/12 border-emerald-400/25" },
          ].map((p) => {
            const Icon = p.icon;
            return (
              <span
                key={p.label}
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition hover:scale-105 ${p.color}`}
              >
                <Icon className="h-3.5 w-3.5" />
                {p.label}
              </span>
            );
          })}
        </section>

        {/* 3-STEP CLEAN VECTOR BENTO CARDS (NO GENERIC IMAGES) */}
        <section className="mt-18">
          <div className="text-center">
            <span className="text-xs font-bold uppercase tracking-[0.18em] text-[#7dede5]">
              Simple &amp; Rapide
            </span>
            <h2 className="mt-2 text-2xl font-extrabold text-white sm:text-3xl">
              Comment activer votre appareil en 3 étapes ?
            </h2>
          </div>

          <div className="mt-9 grid gap-6 md:grid-cols-3">
            {/* Step 01 */}
            <article className="glass-card glass-hover flex flex-col justify-between rounded-3xl p-6">
              <div>
                <div className="flex items-center justify-between">
                  <div className="icon-orb h-11 w-11 bg-gradient-to-br from-[#40baff]/30 to-[#4870f4]/30 text-[#c8f4ff]">
                    <QrCode className="h-5 w-5" />
                  </div>
                  <span className="mac-mono text-xs font-bold text-[#7dede5]/70">ÉTAPE 01</span>
                </div>
                <h3 className="mt-5 text-base font-bold text-white">
                  Relevez votre MAC &amp; Key
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#8e9bb5]">
                  Ouvrez ApazPlayer sur votre TV, PS5 ou PC. Votre adresse MAC, votre code à 6
                  chiffres et un QR Code s&apos;affichent à l&apos;écran.
                </p>
              </div>
              <div className="mt-5 flex items-center justify-between rounded-2xl border border-white/10 bg-[#040915]/80 px-4 py-3 text-xs">
                <span className="mac-mono text-[#c8f4ff]">76:D0:39:0E:B3:CA</span>
                <span className="mac-mono rounded-md bg-[#7dede5]/15 px-2 py-0.5 font-bold text-[#7dede5]">
                  776670
                </span>
              </div>
            </article>

            {/* Step 02 */}
            <article className="glass-card glass-hover flex flex-col justify-between rounded-3xl p-6">
              <div>
                <div className="flex items-center justify-between">
                  <div className="icon-orb h-11 w-11 bg-gradient-to-br from-[#7dede5]/30 to-[#40baff]/30 text-[#c8f4ff]">
                    <Zap className="h-5 w-5" />
                  </div>
                  <span className="mac-mono text-xs font-bold text-[#7dede5]/70">ÉTAPE 02</span>
                </div>
                <h3 className="mt-5 text-base font-bold text-white">
                  Envoyez vos playlists à distance
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#8e9bb5]">
                  Depuis votre smartphone, ajoutez vos liens M3U ou comptes Xtream sans utiliser la
                  télécommande. Tout est chiffré AES-256.
                </p>
              </div>
              <div className="mt-5 flex items-center justify-between rounded-2xl border border-white/10 bg-[#040915]/80 px-4 py-3 text-xs">
                <span className="font-semibold text-white">M3U · Xtream Codes</span>
                <span className="inline-flex items-center gap-1 font-semibold text-[#40baff]">
                  <Lock className="h-3 w-3" /> AES-256
                </span>
              </div>
            </article>

            {/* Step 03 */}
            <article className="glass-card glass-hover flex flex-col justify-between rounded-3xl p-6">
              <div>
                <div className="flex items-center justify-between">
                  <div className="icon-orb h-11 w-11 bg-gradient-to-br from-[#4870f4]/35 to-[#7dede5]/25 text-[#c8f4ff]">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <span className="mac-mono text-xs font-bold text-[#7dede5]/70">ÉTAPE 03</span>
                </div>
                <h3 className="mt-5 text-base font-bold text-white">
                  Activez en 1 clic — À vie ou 1 An
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#8e9bb5]">
                  Profitez de 14 jours gratuits puis activez par carte (Stripe) ou code Voucher.
                  Votre écran se débloque instantanément.
                </p>
              </div>
              <div className="mt-5 flex items-center justify-between rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.06] px-4 py-3 text-xs">
                <span className="text-[#8e9bb5]">Essai 14j</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#7dede5]" />
                <span className="font-bold text-emerald-300">✓ Actif À Vie</span>
              </div>
            </article>
          </div>
        </section>

        {/* PRICING B2C + B2B */}
        <section id="tarifs" className="mt-20">
          <div className="text-center">
            <span className="text-xs font-bold uppercase tracking-[0.18em] text-[#40baff]">
              Tarifs transparents
            </span>
            <h2 className="mt-2 text-2xl font-extrabold text-white sm:text-3xl">
              Sans abonnement mensuel, sans renouvellement caché
            </h2>
            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-amber-400/35 bg-amber-400/10 px-4 py-1.5 text-xs font-semibold text-amber-200">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              Offre de lancement valable jusqu&apos;au 31 décembre — Paiement international accepté (EUR, USD, GBP, MAD…)
            </div>
          </div>

          <div className="mx-auto mt-9 grid max-w-4xl gap-6 md:grid-cols-2">
            <div className="glass-card glass-hover flex flex-col justify-between rounded-3xl p-7">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#8e9bb5]">
                    Particuliers
                  </span>
                  <span className="rounded-full bg-amber-400/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                    -40% jusqu&apos;au 31 déc.
                  </span>
                </div>
                <h3 className="mt-1 text-xl font-bold text-white">Licence 1 An</h3>
                <div className="mt-4 flex items-baseline gap-2">
                  <span className="text-4xl font-extrabold text-white">5,99 €</span>
                  <span className="text-base font-semibold text-[#8e9bb5] line-through">9,99 €</span>
                  <span className="text-xs text-[#8e9bb5]">/ 12 mois</span>
                </div>
                <ul className="mt-5 space-y-2.5 text-xs text-[#c5d9e8]">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-[#7dede5]" /> Activation complète pour 1 appareil
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-[#7dede5]" /> Gestion playlists M3U &amp; Xtream à distance
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-[#7dede5]" /> Aucun prélèvement automatique
                  </li>
                </ul>
              </div>
              <Link
                href="/portal"
                className="mt-7 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/8 py-3 text-sm font-semibold text-white transition hover:bg-white/14"
              >
                Activer 1 An
              </Link>
            </div>

            <div className="glass-card glass-hover relative flex flex-col justify-between rounded-3xl border-[#7dede5]/45 p-7 ring-1 ring-[#7dede5]/25">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#7dede5]">
                    Le plus populaire
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#7dede5]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#7dede5]">
                    <Sparkles className="h-3 w-3" /> -38% jusqu&apos;au 31 déc.
                  </span>
                </div>
                <h3 className="mt-1 text-xl font-bold text-white">Licence À Vie</h3>
                <div className="mt-4 flex items-baseline gap-2">
                  <span className="grad-text text-4xl font-extrabold">9,99 €</span>
                  <span className="text-base font-semibold text-[#8e9bb5] line-through">15,99 €</span>
                  <span className="text-xs text-[#8e9bb5]">paiement unique</span>
                </div>
                <ul className="mt-5 space-y-2.5 text-xs text-[#c5d9e8]">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-[#7dede5]" /> Activation permanente sur votre appareil
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-[#7dede5]" /> Toutes les mises à jour incluses
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-[#7dede5]" /> Synchro playlists illimitée + code PIN
                  </li>
                </ul>
              </div>
              <Link
                href="/portal"
                className="btn-apaz mt-7 inline-flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm"
              >
                Activer À Vie
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* Discreet B2B Reseller Banner (no wholesale price exposed publicly) */}
          <div className="glass-card mx-auto mt-6 flex max-w-4xl flex-col items-start justify-between gap-4 rounded-3xl border-[#40baff]/25 p-6 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3.5">
              <div className="icon-orb h-11 w-11 shrink-0 bg-[#40baff]/15 text-[#7dede5]">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">
                  Vous êtes revendeur ou professionnel ?
                </h3>
                <p className="mt-1 text-xs text-[#8e9bb5]">
                  Tarifs dégressifs réservés aux pros · Crédits sans expiration · Activation MAC en 1 clic, sous-revendeurs &amp; transfert MAC.
                </p>
              </div>
            </div>
            <Link
              href="/reseller"
              className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-[#40baff]/35 bg-[#40baff]/12 px-5 py-2.5 text-xs font-semibold text-[#c8f4ff] transition hover:bg-[#40baff]/20"
            >
              Ouvrir l&apos;Espace Revendeur
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>

        {/* FAQ */}
        <section className="mt-20">
          <h2 className="text-center text-2xl font-extrabold text-white">Questions fréquentes</h2>
          <div className="mx-auto mt-6 max-w-3xl space-y-3">
            {FAQ_ITEMS.map((item) => (
              <details
                key={item.q}
                className="glass-card group rounded-2xl px-6 py-4 transition open:border-[#40baff]/40"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-white">
                  {item.q}
                  <ChevronDown className="h-4 w-4 shrink-0 text-[#8e9bb5] transition group-open:rotate-180 group-open:text-[#7dede5]" />
                </summary>
                <p className="mt-3 text-xs leading-relaxed text-[#8e9bb5]">{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* TRUST & LEGAL FOOTER */}
        <section className="glass-card mt-16 grid gap-6 rounded-3xl p-6 sm:grid-cols-3">
          <div className="flex items-start gap-3.5">
            <div className="icon-orb h-10 w-10 shrink-0 bg-[#40baff]/15 text-[#40baff]">
              <KeyRound className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                Licences signées Ed25519
              </h3>
              <p className="mt-1 text-xs text-[#8e9bb5]">
                Vérification cryptographique fiable avec grâce hors-ligne de 72h.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3.5">
            <div className="icon-orb h-10 w-10 shrink-0 bg-[#7dede5]/15 text-[#7dede5]">
              <CreditCard className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                Paiement sécurisé Stripe
              </h3>
              <p className="mt-1 text-xs text-[#8e9bb5]">
                Cartes bancaires chiffrées et déblocage immédiat de votre appareil.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3.5">
            <div className="icon-orb h-10 w-10 shrink-0 bg-[#4870f4]/20 text-[#88a8ff]">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                Lecteur logiciel uniquement
              </h3>
              <p className="mt-1 text-xs text-[#8e9bb5]">
                ApazPlayer ne fournit, n&apos;héberge et ne vend aucun contenu multimédia.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
