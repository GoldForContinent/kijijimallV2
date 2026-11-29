import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Services are now a marketplace category, but old links keep working. */
export default function ServicesPage() {
  redirect("/marketplace/category/services");
}
