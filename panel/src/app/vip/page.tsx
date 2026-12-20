import { VipCatalogClient } from "@/components/VipCatalogClient";
import { hasValidVipSession } from "@/lib/vip-auth";

export const dynamic = "force-dynamic";

export default async function VipPage() {
  const authenticated = await hasValidVipSession();

  return <VipCatalogClient initialAuthenticated={authenticated} />;
}
