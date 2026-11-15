import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function MenuItem({
  href,
  onGo,
  icon,
  label,
}: {
  href: string;
  onGo: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <Link
      href={href}
      onClick={onGo}
      className="tap flex items-center gap-2.5 rounded-(--radius-sm) px-3 py-2.5 text-sm font-semibold transition hover:bg-mist/60"
    >
      <span className="text-quiet">{icon}</span>
      {label}
      <ArrowRight className="ml-auto h-3.5 w-3.5 text-faint" />
    </Link>
  );
}

/** Lets an admin flip between admin, customer and rider experiences. */

