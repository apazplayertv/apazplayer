import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, Lock } from "lucide-react";
import { BrandHeader } from "@/components/BrandHeader";

export const metadata: Metadata = {
  title: "Politique de confidentialité — ApazPlayer",
  description:
    "Comment ApazPlayer protège et traite vos données personnelles conformément au RGPD.",
};

export default function PrivacyPage() {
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
            <Lock className="h-3.5 w-3.5" />
            <span>Protection des données · RGPD</span>
          </div>
          <h1 className="mt-2.5 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Politique de confidentialité
          </h1>
          <p className="mt-2 text-xs text-[#6e7e99]">Dernière mise à jour : décembre 2026</p>
        </header>

        <div className="mt-8 space-y-6 rounded-[28px] border border-white/[0.08] bg-white/[0.03] p-6 text-sm leading-relaxed text-[#b6c5dc] backdrop-blur-2xl sm:p-9">
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-white">1. Données collectées</h2>
            <p>
              Nous collectons uniquement les données strictement nécessaires au fonctionnement du
              lecteur ApazPlayer, à l&apos;activation de votre licence et au support client :
            </p>
            <ul className="list-disc space-y-1.5 pl-5 text-[#9fb2c9]">
              <li>
                <strong className="text-white">Données techniques d&apos;appareil</strong> :
                adresse MAC, plateforme (Windows, TV, PS5…), version de l&apos;application et
                statut de licence.
              </li>
              <li>
                <strong className="text-white">Données de contact (optionnelles)</strong> : adresse
                e-mail, nom ou téléphone renseignés volontairement lors d&apos;une commande ou
                d&apos;une demande d&apos;assistance.
              </li>
              <li>
                <strong className="text-white">Données de paiement</strong> : traitées
                exclusivement par notre prestataire certifié PCI-DSS{" "}
                <strong className="text-white">Stripe</strong>. ApazPlayer ne voit et ne stocke
                jamais votre numéro de carte bancaire.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-white">2. Utilisation des données</h2>
            <p>Vos données servent uniquement à :</p>
            <ul className="list-disc space-y-1.5 pl-5 text-[#9fb2c9]">
              <li>Activer et vérifier votre licence logicielle sur votre appareil ;</li>
              <li>Synchroniser vos playlists personnelles depuis le portail sécurisé ;</li>
              <li>Répondre à vos demandes d&apos;assistance et assurer le suivi de vos commandes ;</li>
              <li>Prévenir la fraude et sécuriser l&apos;accès à votre espace membre.</li>
            </ul>
            <p>
              Nous ne vendons, ne louons et ne partageons jamais vos données personnelles à des
              fins publicitaires.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-white">
              3. Conservation &amp; sécurité
            </h2>
            <p>
              Les communications entre l&apos;application, le portail et nos serveurs sont chiffrées
              en HTTPS/TLS et les licences sont signées cryptographiquement (Ed25519). Les données
              de support sont conservées pendant la durée nécessaire au suivi de votre compte et
              peuvent être supprimées sur simple demande.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-white">4. Vos droits (RGPD)</h2>
            <p>
              Conformément au Règlement Général sur la Protection des Données (RGPD), vous disposez
              d&apos;un droit d&apos;accès, de rectification, de portabilité et de suppression de
              vos données personnelles. Pour exercer ce droit, écrivez-nous à{" "}
              <a
                href="mailto:support@apazplayer.com"
                className="text-[#7dede5] underline underline-offset-2 hover:text-white"
              >
                support@apazplayer.com
              </a>
              .
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
