"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { MapPin } from "lucide-react";
import { PageHero } from "@/components/PageHero";

interface ZoneRow {
  id: number;
  name: string | null;
  slug: string | null;
  county_id?: number | null;
}

interface CountyRow {
  id: number;
  name: string | null;
  code: string | null;
}

interface ListingRow {
  id: number;
  title: string;
  kind: string;
  price: number;
}

export default function ZonePage() {
  const { slug } = useParams<{ slug: string }>();
  const [zone, setZone] = useState<ZoneRow | null>(null);
  const [county, setCounty] = useState<CountyRow | null>(null);
  const [listings, setListings] = useState<ListingRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!slug) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/zone-details?slug=${encodeURIComponent(String(slug))}`);
        const data = await res.json();
        if (cancelled) return;
        setZone(data.zone ? (data.zone as ZoneRow) : null);
        setCounty(data.county ? (data.county as CountyRow) : null);
      } catch {
        if (!cancelled) setZone(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  useEffect(() => {
    if (!zone?.id) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/zone-listings?zoneId=${zone.id}`);
        const data = await res.json();
        if (!cancelled) setListings(Array.isArray(data.listings) ? data.listings : []);
      } catch {
        if (!cancelled) setListings([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [zone?.id]);

  if (loading) {
    return <div className="p-6 text-sm text-quiet">Loading zone…</div>;
  }
  if (!zone) {
    return (
      <div className="p-6">
        <h1 className="font-display text-2xl font-extrabold">Zone not found</h1>
        <p className="mt-2 text-sm text-quiet">
          The zone &ldquo;{String(slug)}&rdquo; could not be found. Check the spelling or browse available counties.
        </p>
      </div>
    );
  }

  return (
    <div className="p-6">
      <PageHero
        className="mb-6"
        size="sm"
        eyebrow={county?.name ? `${county.name} County` : "Zone"}
        icon={<MapPin className="h-3 w-3" />}
        title={`${zone.name}${county ? `, ${county.name} County` : ""}`}
        sub={county?.name ? `${county.name} County` : "Browse shops and listings in this zone"}
      />

      <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-(--radius-md) border border-edge p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-quiet">Listings</p>
          <p className="font-display text-3xl font-extrabold">{listings.length}</p>
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="font-display text-lg font-extrabold">Listings in this zone</h2>
        {listings.length === 0 && (
          <p className="text-sm text-quiet">
            No listings in this zone yet. <Link href="/" className="font-bold">Browse all listings</Link>
          </p>
        )}
        {listings.map((listing) => (
          <div key={listing.id} className="rounded-(--radius-md) border border-edge p-4">
            <h3 className="font-bold">{listing.title}</h3>
            <p className="text-xs text-quiet">{listing.kind}</p>
            <p className="text-sm font-bold">{`Ksh ${listing.price}`}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
