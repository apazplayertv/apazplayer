import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Espace Revendeur — ApazPlayer",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function ResellerLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
