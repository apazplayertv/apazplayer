"use client";

import dynamic from "next/dynamic";

const SupportChatWidget = dynamic(
  () => import("@/components/SupportChatWidget").then((m) => m.SupportChatWidget),
  { ssr: false }
);

export function LazySupportChatWidget() {
  return <SupportChatWidget />;
}
