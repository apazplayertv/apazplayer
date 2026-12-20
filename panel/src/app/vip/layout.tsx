import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Espace Privé — ApazPlayer",
  description: "Accès privé protégé par mot de passe.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
};

export default function VipLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
