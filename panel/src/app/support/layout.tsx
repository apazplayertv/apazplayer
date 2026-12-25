import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Support & Aide — ApazPlayer",
  description:
    "Contactez le support ApazPlayer, accédez à votre Espace Membre ou consultez les réponses aux questions fréquentes.",
};

export default function SupportLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
