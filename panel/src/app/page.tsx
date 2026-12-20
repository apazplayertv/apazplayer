import Link from "next/link";
import {
  ArrowRight,
  Check,
  ChevronDown,
  ExternalLink,
  QrCode,
  ShieldCheck,
  Users,
  Zap,
} from "lucide-react";
import { BrandHeader } from "@/components/BrandHeader";
import { LocalizedLicenseImage } from "@/components/LocalizedLicenseImage";

const FAQ_ITEMS = [
  {
    q: "ApazPlayer fournit-il des chaînes TV ou des abonnements IPTV ?",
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
          <div className="inline-flex items-center gap-2 text-xs font-medium tracking-wide text-[#8e9bb5]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#7dede5]" />
            <span>14 jours d&apos;essai gratuit inclus</span>
          </div>
          <h1 className="mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-4xl font-semibold tracking-tight text-white sm:gap-x-4 sm:text-6xl sm:leading-[1.06]">
            <span>Activez</span>
            <span
              className="inline-flex h-12 w-12 items-center justify-center rounded-[16px] border border-white/15 bg-gradient-to-b from-white/[0.1] to-white/[0.03] shadow-[0_14px_38px_-10px_rgba(64,186,255,0.45)] backdrop-blur-xl sm:h-16 sm:w-16 sm:rounded-[20px]"
              aria-label="ApazPlayer"
            >
              <img
                src="/apaz-bird.svg"
                alt="ApazPlayer"
                className="h-7 w-8 drop-shadow-[0_4px_12px_rgba(125,237,229,0.35)] sm:h-9 sm:w-10"
              />
            </span>
            <span>en un clic.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base font-normal leading-relaxed text-[#8e9bb5] sm:text-lg">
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
              className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.04] px-6 py-3.5 text-sm font-medium text-white transition hover:bg-white/[0.09]"
            >
              Voir les tarifs
            </a>
          </div>

          <p className="mt-10 text-xs tracking-wide text-[#6e7e99]">
            Windows &amp; macOS · Android TV · PlayStation 5 · Samsung Tizen · LG webOS
          </p>
        </section>

        {/* 3 Minimal Steps */}
        <section className="mx-auto mt-20 grid max-w-4xl gap-4 md:grid-cols-3 sm:mt-24">
          <article className="flex flex-col justify-between gap-6 rounded-3xl border border-white/[0.08] bg-white/[0.025] p-6 backdrop-blur-xl">
            <div className="flex items-center justify-between">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-white/[0.07] text-white/90">
                <QrCode className="h-4.5 w-4.5" />
              </span>
              <span className="mac-mono text-xs text-[#6e7e99]">01</span>
            </div>
            <div>
              <h2 className="text-base font-semibold tracking-tight text-white">
                Relevez votre MAC &amp; Key
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#8e9bb5]">
                Ouvrez ApazPlayer sur votre écran ou scannez le QR Code.
              </p>
            </div>
          </article>

          <article className="flex flex-col justify-between gap-6 rounded-3xl border border-white/[0.08] bg-white/[0.025] p-6 backdrop-blur-xl">
            <div className="flex items-center justify-between">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[#7dede5]/12 text-[#7dede5]">
                <Zap className="h-4.5 w-4.5" />
              </span>
              <span className="mac-mono text-xs text-[#6e7e99]">02</span>
            </div>
            <div>
              <h2 className="text-base font-semibold tracking-tight text-white">
                Envoyez vos playlists
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#8e9bb5]">
                Ajoutez vos liens M3U ou Xtream depuis votre téléphone, chiffrés AES-256.
              </p>
            </div>
          </article>

          <article className="flex flex-col justify-between gap-6 rounded-3xl border border-white/[0.08] bg-white/[0.025] p-6 backdrop-blur-xl">
            <div className="flex items-center justify-between">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-400/12 text-emerald-300">
                <ShieldCheck className="h-4.5 w-4.5" />
              </span>
              <span className="mac-mono text-xs text-[#6e7e99]">03</span>
            </div>
            <div>
              <h2 className="text-base font-semibold tracking-tight text-white">
                Activez en 1 clic
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#8e9bb5]">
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
            <p className="mt-2.5 text-sm text-[#8e9bb5] sm:text-base">
              Paiement unique, sans abonnement mensuel ni renouvellement caché.
            </p>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-2">
            {/* 1 Year */}
            <div className="group flex flex-col justify-between rounded-[28px] border border-white/[0.09] bg-white/[0.03] p-7 backdrop-blur-2xl transition hover:bg-white/[0.045]">
              <div>
                <div className="mb-6 aspect-[16/9] overflow-hidden rounded-2xl border border-white/[0.08] bg-black/30">
                  <LocalizedLicenseImage
                    plan="b2c_1y"
                    alt="Licence 1 An ApazPlayer"
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-lg font-semibold tracking-tight text-white">Licence 1 An</h3>
                  <span className="rounded-full bg-white/[0.08] px-2.5 py-0.5 text-[11px] font-medium text-[#c5d9e8]">
                    -40%
                  </span>
                </div>
                <div className="mt-4 flex items-baseline gap-2">
                  <span className="text-4xl font-semibold tracking-tight text-white">5,99 €</span>
                  <span className="text-sm text-[#6e7e99] line-through">9,99 €</span>
                  <span className="text-xs text-[#8e9bb5]">/ 12 mois</span>
                </div>
                <ul className="mt-6 space-y-2.5 text-xs text-[#a8bcd6]">
                  <li className="flex items-center gap-2.5">
                    <Check className="h-3.5 w-3.5 text-[#7dede5]" /> Activation complète pour 1 appareil
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="h-3.5 w-3.5 text-[#7dede5]" /> Playlists M3U &amp; Xtream à distance
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="h-3.5 w-3.5 text-[#7dede5]" /> Aucun prélèvement automatique
                  </li>
                </ul>
              </div>
              <Link
                href="/portal"
                className="mt-8 inline-flex w-full items-center justify-center rounded-2xl border border-white/15 bg-white/[0.06] py-3.5 text-sm font-semibold text-white transition hover:bg-white/[0.12]"
              >
                Activer 1 An
              </Link>
            </div>

            {/* Lifetime */}
            <div className="group flex flex-col justify-between rounded-[28px] border border-white/20 bg-white/[0.04] p-7 backdrop-blur-2xl transition hover:bg-white/[0.055]">
              <div>
                <div className="mb-6 aspect-[16/9] overflow-hidden rounded-2xl border border-white/[0.08] bg-black/30">
                  <LocalizedLicenseImage
                    plan="b2c_lifetime"
                    alt="Licence À Vie ApazPlayer"
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-lg font-semibold tracking-tight text-white">Licence À Vie</h3>
                  <span className="rounded-full bg-[#7dede5]/15 px-2.5 py-0.5 text-[11px] font-medium text-[#7dede5]">
                    Le plus populaire · -38%
                  </span>
                </div>
                <div className="mt-4 flex items-baseline gap-2">
                  <span className="text-4xl font-semibold tracking-tight text-white">9,99 €</span>
                  <span className="text-sm text-[#6e7e99] line-through">15,99 €</span>
                  <span className="text-xs text-[#8e9bb5]">paiement unique</span>
                </div>
                <ul className="mt-6 space-y-2.5 text-xs text-[#a8bcd6]">
                  <li className="flex items-center gap-2.5">
                    <Check className="h-3.5 w-3.5 text-[#7dede5]" /> Activation permanente sur votre appareil
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="h-3.5 w-3.5 text-[#7dede5]" /> Toutes les mises à jour incluses
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="h-3.5 w-3.5 text-[#7dede5]" /> Synchro playlists illimitée + code PIN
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

          {/* Discreet B2B Reseller Banner */}
          <div className="mt-5 flex flex-col items-start justify-between gap-4 rounded-3xl border border-white/[0.08] bg-white/[0.025] p-6 backdrop-blur-xl sm:flex-row sm:items-center">
            <div className="flex items-center gap-3.5">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/[0.07] text-white/90">
                <Users className="h-4.5 w-4.5" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Vous êtes revendeur ou professionnel ?
                </h3>
                <p className="mt-0.5 text-xs text-[#8e9bb5]">
                  Tarifs pros dégressifs · Crédits sans expiration · Activation en 1 clic.
                </p>
              </div>
            </div>
            <Link
              href="/reseller"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-2xl border border-white/12 bg-white/[0.05] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/[0.12]"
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
                  <ChevronDown className="h-4 w-4 shrink-0 text-[#6e7e99] transition-transform duration-200 group-open:rotate-180 group-open:text-white" />
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-[#8e9bb5]">{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Quiet Footer */}
        <footer className="mt-20 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-6 text-xs text-[#6e7e99]">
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
