import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Apaz Admin",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
  manifest: "/manifest-admin.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Apaz Admin",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/admin-icon-192.png?v=2", sizes: "192x192", type: "image/png" },
      { url: "/admin-icon-512.png?v=2", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/admin-icon-180.png?v=2", sizes: "180x180", type: "image/png" }],
  },
};

export default function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
