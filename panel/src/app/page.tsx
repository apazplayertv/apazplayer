import Link from "next/link";
import {
  ArrowRight,
  Check,
  ChevronDown,
  CreditCard,
  ExternalLink,
  Infinity as InfinityIcon,
  Lock,
  QrCode,
  ShieldCheck,
  Ticket,
  Users,
  Zap,
} from "lucide-react";
import { BrandHeader } from "@/components/BrandHeader";

const FAQ_ITEMS = [
  {
    q: "ApazPlayer fournit-il des chaînes TV ou des abonnements ?",
    a: "Non. ApazPlayer est exclusivement un lecteur multimédia logiciel. L'activation débloque uniquement l'application sur votre appareil ; vous ajoutez librement vos propres playlists M3U ou comptes Xtream.",
  },
  {
    q: "Comment fonctionne l'essai gratuit de 14 jours ?",
    a: "Dès la première ouverture d'ApazPlayer sur votre TV, PS5 ou PC, vous profitez de 14 jours complets sans carte bancaire.",
  },
  {
    q: "Comment envoyer mes playlists sans tout taper à la télécommande ?",
    a: "Scannez le QR Code affiché dans ApazPlayer (ou saisissez votre MAC + Device Key sur le Portail Client) et collez votre lien M3U ou compte Xtream depuis votre téléphone.",
  },
  {
    q: "Que se passe-t-il si je change de télévision ou de boîtier ?",
    a: "Une licence est liée à l'adresse MAC de l'appareil. En cas de changement d'équipement, notre support ou votre revendeur peut transférer votre licence vers votre nouvelle MAC.",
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
            className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-white/90 transition hover:bg-white/[0.12] hover:text-white"
          >
            <span className="hidden sm:inline">Télécharger l&apos;app</span>
            <span className="sm:hidden">App</span>
            <ExternalLink className="h-3 w-3" />
          </a>
        }
      />

      <main className="mx-auto max-w-5xl px-5 pb-24 pt-14 sm:px-8 sm:pt-24">
        {/* Centered Apple-style Hero */}
        <section className="mx-auto max-w-3xl text-center">
          <div className="mx-auto mb-6 inline-flex h-14 w-14 items-center justify-center rounded-[18px] border border-white/15 bg-gradient-to-b from-white/[0.1] to-white/[0.03] shadow-[0_14px_38px_-10px_rgba(64,186,255,0.45)] backdrop-blur-xl sm:h-16 sm:w-16 sm:rounded-[20px]">
            <img
              src="/apaz-bird.svg"
              alt="ApazPlayer"
              className="h-8 w-9 drop-shadow-[0_4px_12px_rgba(125,237,229,0.35)] sm:h-9 sm:w-10"
            />
          </div>
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1 text-xs font-medium tracking-wide text-[#a8bcd6]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#7dede5]" />
              <span>14 jours d&apos;essai gratuit inclus</span>
            </div>
          </div>
          <h1 className="mt-5 flex flex-wrap items-baseline justify-center gap-x-2.5 gap-y-1 text-4xl font-semibold tracking-tight text-white sm:gap-x-3.5 sm:text-6xl sm:leading-[1.08]">
            <span>Activez</span>
            <span
              dir="ltr"
              data-no-i18n
              className="bg-gradient-to-r from-white via-[#d9f7f6] to-[#7dede5] bg-clip-text font-bold text-transparent"
            >
              ApazPlayer
            </span>
            <span>en un clic.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base font-normal leading-relaxed text-[#9dabc4] sm:text-lg">
            Connectez votre TV, PS5 ou PC avec votre adresse MAC et Device Key, puis gérez vos playlists à distance.
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/portal"
              className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3.5 text-sm font-semibold text-[#060911] transition hover:bg-white/90 active:scale-[0.98]"
            >
              <span>Activer mon appareil</span>
              <ArrowRight className="h-4 w-4 rtl:rotate-180" />
            </Link>
            <a
              href="#tarifs"
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.05] px-6 py-3.5 text-sm font-medium text-white transition hover:bg-white/[0.1]"
            >
              Voir les tarifs
            </a>
          </div>

          <p className="mt-10 text-xs font-medium tracking-wide text-[#94a3bd]">
            Windows &amp; macOS · Android TV · PlayStation 5 · Samsung Tizen · LG webOS
          </p>
        </section>

        {/* 3 Minimal Steps */}
        <section className="mx-auto mt-20 grid max-w-4xl gap-4 md:grid-cols-3 sm:mt-24">
          <article className="flex flex-col justify-between gap-6 rounded-3xl border border-white/[0.09] bg-white/[0.03] p-6 backdrop-blur-xl">
            <div className="flex items-center justify-between">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-white/[0.08] text-white/95">
                <QrCode className="h-4.5 w-4.5" />
              </span>
              <span className="mac-mono text-xs font-medium text-[#8e9bb5]">01</span>
            </div>
            <div>
              <h2 className="text-base font-semibold tracking-tight text-white">
                Relevez votre MAC &amp; Key
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#9dabc4]">
                Ouvrez ApazPlayer sur votre écran ou scannez le QR Code.
              </p>
            </div>
          </article>

          <article className="flex flex-col justify-between gap-6 rounded-3xl border border-white/[0.09] bg-white/[0.03] p-6 backdrop-blur-xl">
            <div className="flex items-center justify-between">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[#7dede5]/14 text-[#7dede5]">
                <Zap className="h-4.5 w-4.5" />
              </span>
              <span className="mac-mono text-xs font-medium text-[#8e9bb5]">02</span>
            </div>
            <div>
              <h2 className="text-base font-semibold tracking-tight text-white">
                Envoyez vos playlists
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#9dabc4]">
                Ajoutez vos liens M3U ou Xtream depuis votre téléphone, chiffrés AES-256.
              </p>
            </div>
          </article>

          <article className="flex flex-col justify-between gap-6 rounded-3xl border border-white/[0.09] bg-white/[0.03] p-6 backdrop-blur-xl">
            <div className="flex items-center justify-between">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-400/14 text-emerald-300">
                <ShieldCheck className="h-4.5 w-4.5" />
              </span>
              <span className="mac-mono text-xs font-medium text-[#8e9bb5]">03</span>
            </div>
            <div>
              <h2 className="text-base font-semibold tracking-tight text-white">
                Activez en 1 clic
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#9dabc4]">
                Licence 1 An ou À Vie par carte, PayPal ou code prépayé.
              </p>
            </div>
          </article>
        </section>

        {/* Pricing */}
        <section id="tarifs" className="mx-auto mt-24 max-w-4xl">
          <div className="text-center">
            <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-4xl">
              Tarifs transparents
            </h2>
            <p className="mt-2.5 text-sm text-[#9dabc4] sm:text-base">
              Paiement unique, sans abonnement mensuel ni renouvellement caché.
            </p>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-2">
            {/* 1 Year */}
            <div className="group flex flex-col justify-between rounded-[28px] border border-white/[0.1] bg-white/[0.03] p-7 backdrop-blur-2xl transition hover:border-white/[0.16] hover:bg-white/[0.045]">
              <div>
                <div className="relative mb-6 flex aspect-[16/9] flex-col items-center justify-center overflow-hidden rounded-2xl border border-white/[0.1] bg-[radial-gradient(ellipse_at_top,rgba(56,146,214,0.28),rgba(8,18,34,0.92)_65%,rgba(5,10,20,1))] p-6 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
                  <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#7dede5]/40 to-transparent" />
                  <img
                    src="/apaz-bird.svg"
                    alt="ApazPlayer"
                    className="h-9 w-10 drop-shadow-[0_6px_18px_rgba(96,195,255,0.45)] transition duration-500 group-hover:scale-105"
                  />
                  <span dir="ltr" data-no-i18n className="mt-3 text-xl font-bold tracking-tight">
                    <span className="text-white">Apaz</span>
                    <span className="font-normal text-[#c5d9e8]">Player</span>
                  </span>
                  <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.07] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-white/95 backdrop-blur-md">
                    <Check className="h-3 w-3 text-[#7dede5]" />
                    <span>Licence 1 An</span>
                  </span>
                  <span className="mt-2.5 text-[11px] font-medium text-[#9fb0c8]">
                    1 appareil · 12 mois
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-lg font-semibold tracking-tight text-white">Licence 1 An</h3>
                  <span className="rounded-full bg-white/[0.09] px-2.5 py-0.5 text-[11px] font-medium text-[#d4e2f0]">
                    -40%
                  </span>
                </div>
                <div className="mt-4 flex items-baseline gap-2">
                  <span className="text-4xl font-semibold tracking-tight text-white">5,99 €</span>
                  <span className="text-sm text-[#8a98b0] line-through">9,99 €</span>
                  <span className="text-xs text-[#9dabc4]">/ 12 mois</span>
                </div>
                <ul className="mt-6 space-y-2.5 text-xs text-[#bccce0]">
                  <li className="flex items-center gap-2.5">
                    <Check className="h-3.5 w-3.5 shrink-0 text-[#7dede5]" /> Activation complète pour 1 appareil
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="h-3.5 w-3.5 shrink-0 text-[#7dede5]" /> Playlists M3U &amp; Xtream à distance
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="h-3.5 w-3.5 shrink-0 text-[#7dede5]" /> Aucun prélèvement automatique
                  </li>
                </ul>
              </div>
              <Link
                href="/portal"
                className="mt-8 inline-flex w-full items-center justify-center rounded-2xl border border-white/15 bg-white/[0.07] py-3.5 text-sm font-semibold text-white transition hover:bg-white/[0.13]"
              >
                Activer 1 An
              </Link>
            </div>

            {/* Lifetime */}
            <div className="group flex flex-col justify-between rounded-[28px] border border-[#7dede5]/30 bg-white/[0.04] p-7 backdrop-blur-2xl transition hover:border-[#7dede5]/45 hover:bg-white/[0.055]">
              <div>
                <div className="relative mb-6 flex aspect-[16/9] flex-col items-center justify-center overflow-hidden rounded-2xl border border-[#7dede5]/25 bg-[radial-gradient(ellipse_at_top,rgba(56,198,214,0.32),rgba(8,22,38,0.94)_62%,rgba(5,10,20,1))] p-6 text-center shadow-[inset_0_1px_0_rgba(125,237,229,0.22)]">
                  <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#7dede5]/70 to-transparent" />
                  <img
                    src="/apaz-bird.svg"
                    alt="ApazPlayer"
                    className="h-9 w-10 drop-shadow-[0_6px_20px_rgba(125,237,229,0.55)] transition duration-500 group-hover:scale-105"
                  />
                  <span dir="ltr" data-no-i18n className="mt-3 text-xl font-bold tracking-tight">
                    <span className="text-white">Apaz</span>
                    <span className="font-normal text-[#c5d9e8]">Player</span>
                  </span>
                  <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-[#7dede5]/35 bg-[#7dede5]/14 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#d9fffc] backdrop-blur-md">
                    <InfinityIcon className="h-3.5 w-3.5 text-[#7dede5]" />
                    <span>Licence À Vie</span>
                  </span>
                  <span className="mt-2.5 text-[11px] font-medium text-[#a8c4d4]">
                    1 appareil · Paiement unique
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-lg font-semibold tracking-tight text-white">Licence À Vie</h3>
                  <span className="rounded-full bg-[#7dede5]/15 px-2.5 py-0.5 text-[11px] font-medium text-[#7dede5]">
                    Le plus populaire · -38%
                  </span>
                </div>
                <div className="mt-4 flex items-baseline gap-2">
                  <span className="text-4xl font-semibold tracking-tight text-white">9,99 €</span>
                  <span className="text-sm text-[#8a98b0] line-through">15,99 €</span>
                  <span className="text-xs text-[#9dabc4]">paiement unique</span>
                </div>
                <ul className="mt-6 space-y-2.5 text-xs text-[#bccce0]">
                  <li className="flex items-center gap-2.5">
                    <Check className="h-3.5 w-3.5 shrink-0 text-[#7dede5]" /> Activation permanente sur votre appareil
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="h-3.5 w-3.5 shrink-0 text-[#7dede5]" /> Toutes les mises à jour incluses
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="h-3.5 w-3.5 shrink-0 text-[#7dede5]" /> Synchro playlists illimitée + code PIN
                  </li>
                </ul>
              </div>
              <Link
                href="/portal"
                className="mt-8 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-white py-3.5 text-sm font-semibold text-[#060911] transition hover:bg-white/90 active:scale-[0.99]"
              >
                <span>Activer À Vie</span>
                <ArrowRight className="h-4 w-4 rtl:rotate-180" />
              </Link>
            </div>
          </div>

          {/* Payment Reassurance Strip */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-[11px] font-medium text-[#94a3bd]">
            <span className="inline-flex items-center gap-1.5 text-[#a8bcd6]">
              <Lock className="h-3.5 w-3.5 text-[#7dede5]" />
              <span>Paiement sécurisé Stripe</span>
            </span>
            <span className="hidden text-white/15 sm:inline">·</span>
            <div className="flex flex-wrap items-center justify-center gap-1.5" data-no-i18n>
              <span className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-semibold tracking-wide text-[#c5d9e8]">
                <CreditCard className="h-3 w-3 text-[#94a3bd]" />
                VISA
              </span>
              <span className="inline-flex items-center rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-semibold tracking-wide text-[#c5d9e8]">
                Mastercard
              </span>
              <span className="inline-flex items-center rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-semibold tracking-wide text-[#c5d9e8]">
                Apple Pay
              </span>
              <span className="inline-flex items-center rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-semibold tracking-wide text-[#c5d9e8]">
                PayPal
              </span>
            </div>
            <span className="hidden text-white/15 sm:inline">·</span>
            <span className="inline-flex items-center gap-1 text-[#a8bcd6]">
              <Ticket className="h-3 w-3 text-[#94a3bd]" />
              <span>Code prépayé</span>
            </span>
          </div>

          {/* Discreet B2B Reseller Banner */}
          <div className="mt-6 flex flex-col items-start justify-between gap-4 rounded-3xl border border-white/[0.09] bg-white/[0.03] p-6 backdrop-blur-xl sm:flex-row sm:items-center">
            <div className="flex items-center gap-3.5">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/[0.08] text-white/95">
                <Users className="h-4.5 w-4.5" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Vous êtes revendeur ou professionnel ?
                </h3>
                <p className="mt-0.5 text-xs text-[#9dabc4]">
                  Tarifs pros dégressifs · Crédits sans expiration · Activation en 1 clic.
                </p>
              </div>
            </div>
            <Link
              href="/reseller"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-2xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/[0.12]"
            >
              <span>Espace Revendeur</span>
              <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
            </Link>
          </div>
        </section>

        {/* Minimal FAQ */}
        <section className="mx-auto mt-24 max-w-2xl">
          <h2 className="text-center text-lg font-semibold tracking-tight text-white sm:text-xl">
            Questions fréquentes
          </h2>
          <div className="mt-6 divide-y divide-white/[0.08] border-y border-white/[0.08]">
            {FAQ_ITEMS.map((item) => (
              <details key={item.q} className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium text-white/95 transition hover:text-white">
                  <span>{item.q}</span>
                  <ChevronDown className="h-4 w-4 shrink-0 text-[#8e9bb5] transition-transform duration-200 group-open:rotate-180 group-open:text-white" />
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-[#9dabc4]">{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Quiet Footer */}
        <footer className="mt-20 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-6 text-xs text-[#8a98b0]">
          <span>© 2026 ApazPlayer · Lecteur logiciel uniquement</span>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/terms" className="transition hover:text-white">
              CGV &amp; Conditions
            </Link>
            <Link href="/privacy" className="transition hover:text-white">
              Confidentialité
            </Link>
            <Link href="/support" className="transition hover:text-white">
              Support
            </Link>
            <span className="hidden text-[#4c5b75] sm:inline">·</span>
            <span className="hidden sm:inline">Paiement sécurisé Stripe</span>
          </div>
        </footer>
      </main>
    </div>
  );
}
