"use client";

import { usePanelI18n } from "@/components/PanelI18nProvider";
import { getLicenseImagePath } from "@/lib/portal-packs";

export function LocalizedLicenseImage({
  plan,
  alt,
  className,
}: {
  plan: "b2c_1y" | "b2c_lifetime";
  alt: string;
  className?: string;
}) {
  const { lang } = usePanelI18n();
  return <img src={getLicenseImagePath(plan, lang)} alt={alt} className={className} />;
}
