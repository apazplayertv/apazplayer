import type { Metadata } from "next";
import { InteractivePortalBg } from "@/components/InteractivePortalBg";
import { PanelI18nProvider } from "@/components/PanelI18nProvider";
import { SupportChatWidget } from "@/components/SupportChatWidget";
import "./globals.css";

export const metadata: Metadata = {
  title: "ApazPlayer Panel — Activation, Playlists & Revendeurs",
  description:
    "Portail officiel d'activation par adresse MAC et Device Key, gestion à distance des playlists M3U/Xtream et panel revendeurs ApazPlayer.",
  icons: {
    icon: "/apaz-bird.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <body>
        <PanelI18nProvider>
          <div className="aurora-bg" aria-hidden="true" />
          <InteractivePortalBg />
          <div className="relative z-10">{children}</div>
          <SupportChatWidget />
        </PanelI18nProvider>
      </body>
    </html>
  );
}
