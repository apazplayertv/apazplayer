import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Activer un appareil & Gérer mes playlists — ApazPlayer",
  description:
    "Activez votre licence ApazPlayer par adresse MAC et Device Key, puis ajoutez ou synchronisez vos playlists M3U et Xtream à distance.",
};

export default function PortalLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
