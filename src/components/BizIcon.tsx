import { Package } from "lucide-react";
import { resolveBusinessTypeIcon } from "@/lib/business-type-icons";

/* One place that turns a stored `business_types.icon` key into a real Lucide
   icon. The registry lives in lib so the admin picker and the storefront
   render from exactly the same list. */
export function BizIcon({ name, className }: { name: string; className?: string }) {
  const definition = resolveBusinessTypeIcon(name);
  const Icon = definition.Icon ?? Package;
  return <Icon className={className} />;
}
