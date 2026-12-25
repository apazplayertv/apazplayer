import type { Metadata, Viewport } from "next";
import { InteractivePortalBg } from "@/components/InteractivePortalBg";
import { LazySupportChatWidget } from "@/components/LazySupportChatWidget";
import { PanelI18nProvider } from "@/components/PanelI18nProvider";
import "./globals.css";

export const viewport: Viewport = {
  themeColor: "#02050d",
  viewportFit: "cover",
};

const GOOGLE_SITE_VERIFICATION = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim();

export const metadata: Metadata = {
  metadataBase: new URL("https://panel.apazplayer.com"),
  title: "ApazPlayer Panel — Activation, Playlists & Revendeurs",
  description:
    "Portail officiel d'activation par adresse MAC et Device Key, gestion à distance des playlists M3U/Xtream et panel revendeurs ApazPlayer.",
  alternates: {
    canonical: "./",
  },
  openGraph: {
    type: "website",
    locale: "fr_FR",
    siteName: "ApazPlayer Panel",
    title: "ApazPlayer Panel — Activation, Playlists & Revendeurs",
    description:
      "Portail officiel d'activation par adresse MAC et Device Key, gestion à distance des playlists M3U/Xtream et panel revendeurs ApazPlayer.",
  },
  robots: {
    index: true,
    follow: true,
  },
  ...(GOOGLE_SITE_VERIFICATION
    ? {
        verification: {
          google: GOOGLE_SITE_VERIFICATION,
        },
      }
    : {}),
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "ApazPlayer",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/apaz-bird.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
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
          <LazySupportChatWidget />
        </PanelI18nProvider>
      </body>
    </html>
  );
}
