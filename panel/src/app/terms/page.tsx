import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { BrandHeader } from "@/components/BrandHeader";

export const metadata: Metadata = {
  title: "Conditions d'utilisation & CGV — ApazPlayer",
  description:
    "Conditions générales d'utilisation, de vente et politique de remboursement du logiciel ApazPlayer.",
};

export default function TermsPage() {
  return (
    <div className="min-h-screen">
      <BrandHeader />

      <main className="mx-auto max-w-3xl px-4 pb-24 pt-10 sm:px-6 sm:pt-14">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-xs font-medium text-[#c5d9e8] transition hover:bg-white/[0.08] hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Retour à l&apos;accueil
        </Link>

        <header className="mt-6">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7dede5]">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>ApazPlayer · AIGYROS GROUP</span>
          </div>
          <h1 className="mt-2.5 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Conditions d&apos;utilisation &amp; CGV
          </h1>
          <p className="mt-2 text-xs text-[#6e7e99]">Dernière mise à jour : décembre 2026</p>
        </header>

        <div className="mt-8 space-y-6 rounded-[28px] border border-white/[0.08] bg-white/[0.03] p-6 text-sm leading-relaxed text-[#b6c5dc] backdrop-blur-2xl sm:p-9">
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-white">1. Objet du service</h2>
            <p>
              ApazPlayer est une application logicielle de lecteur multimédia (Windows, macOS,
              Android TV, Samsung Tizen, LG webOS, PlayStation 5) ainsi qu&apos;un portail en ligne
              permettant l&apos;activation de licences logicielles et la gestion à distance des
              playlists personnelles de l&apos;utilisateur.
            </p>
            <p>
              <strong className="text-white">
                ApazPlayer ne fournit, n&apos;héberge, ne vend et ne diffuse aucun contenu audio,
                vidéo, chaîne TV ou flux multimédia.
              </strong>{" "}
              L&apos;utilisateur est seul responsable des sources et playlists qu&apos;il ajoute
              dans son lecteur et garantit disposer des droits légaux nécessaires.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-white">
              2. Essai gratuit, licences et Pass VIP
            </h2>
            <p>
              Chaque appareil nouvellement enregistré bénéficie d&apos;une période d&apos;essai
              gratuit de <strong className="text-white">14 jours</strong> sans carte bancaire afin
              de tester le lecteur avant tout achat.
            </p>
            <ul className="list-disc space-y-1.5 pl-5 text-[#9fb2c9]">
              <li>
                <strong className="text-white">Licence 1 An</strong> : activation logicielle
                complète pour un appareil (identifié par son adresse MAC) pendant 12 mois, sans
                renouvellement automatique.
              </li>
              <li>
                <strong className="text-white">Licence À Vie</strong> : paiement unique pour une
                activation logicielle permanente sur un appareil, mises à jour incluses.
              </li>
              <li>
                <strong className="text-white">Pass VIP (3, 6 ou 12 mois)</strong> : service
                d&apos;assistance technique dédiée, d&apos;accompagnement à la configuration et de
                support prioritaire pour l&apos;utilisation d&apos;ApazPlayer.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-white">3. Paiement sécurisé</h2>
            <p>
              Les paiements sont traités de manière sécurisée par{" "}
              <strong className="text-white">Stripe</strong> (carte bancaire, PayPal, Link). Aucune
              donnée bancaire n&apos;est stockée sur nos serveurs. Le libellé affiché sur votre
              relevé bancaire est <strong className="text-white">APAZPLAYER</strong>.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-white">4. Politique de remboursement</h2>
            <p>
              Si vous rencontrez un problème technique empêchant l&apos;utilisation normale du
              lecteur ou si une commande a été effectuée par erreur, vous pouvez demander un
              remboursement ou un transfert de licence dans un délai de{" "}
              <strong className="text-white">14 jours</strong> suivant l&apos;achat en contactant
              notre support à{" "}
              <a
                href="mailto:support@apazplayer.com"
                className="text-[#7dede5] underline underline-offset-2 hover:text-white"
              >
                support@apazplayer.com
              </a>{" "}
              ou depuis la page{" "}
              <Link href="/support" className="text-[#7dede5] underline underline-offset-2 hover:text-white">
                Support
              </Link>
              . Les demandes légitimes sont traitées sous 48 heures ouvrées.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-white">5. Utilisation responsable</h2>
            <p>
              Toute tentative de fraude, de contournement de licence ou d&apos;usage illicite peut
              entraîner la suspension de l&apos;accès au portail. Pour toute question relative à
              votre commande, privilégiez toujours un contact direct avec notre équipe avant toute
              démarche bancaire : nous répondons rapidement pour trouver une solution.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-white">6. Contact &amp; Éditeur</h2>
            <p>
              Éditeur : <strong className="text-white">AIGYROS GROUP — ApazPlayer</strong>
              <br />
              Support client :{" "}
              <a
                href="mailto:support@apazplayer.com"
                className="text-[#7dede5] underline underline-offset-2 hover:text-white"
              >
                support@apazplayer.com
              </a>{" "}
              ·{" "}
              <Link href="/support" className="text-[#7dede5] underline underline-offset-2 hover:text-white">
                panel.apazplayer.com/support
              </Link>
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
