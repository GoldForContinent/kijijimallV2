"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { MapPin } from "lucide-react";
import { PageHero } from "@/components/PageHero";

interface County {
  id: number;
  name: string | null;
  code: string | null;
}

interface ZoneRow {
  id: number;
  name: string | null;
  slug: string | null;
  countyId: number | null;
}

interface ListingRow {
  id: number;
  zoneId: number;
  title: string;
  kind: string;
  price: number;
}

export default function CountyPage() {
  const { code } = useParams<{ code: string }>();
  const [county, setCounty] = useState<County | null>(null);
  const [zonesList, setZonesList] = useState<ZoneRow[]>([]);
  const [listings, setListings] = useState<ListingRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!code) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/county-details?code=${encodeURIComponent(String(code))}`);
        const data = await res.json();
        if (cancelled) return;
        if (data.county) setCounty(data.county as County);
        else setCounty(null);
      } catch {
        if (!cancelled) setCounty(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [code]);

  useEffect(() => {
    if (!county?.id) return;
    let cancelled = false;
    (async () => {
      try {
        const [zonesRes, listingsRes] = await Promise.all([
          fetch(`/api/county-zones?countyId=${county.id}`),
          fetch(`/api/county-listings?countyId=${county.id}`),
        ]);
        const zoneData = await zonesRes.json();
        const listingData = await listingsRes.json();
        if (cancelled) return;
        setZonesList(Array.isArray(zoneData.zones) ? zoneData.zones : []);
        setListings(Array.isArray(listingData.listings) ? listingData.listings : []);
      } catch {
        if (!cancelled) {
          setZonesList([]);
          setListings([]);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [county?.id]);

  if (loading) {
    return <div className="p-6 text-sm text-quiet">Loading county…</div>;
  }
  if (!county) {
    return (
      <div className="p-6">
        <h1 className="font-display text-2xl font-extrabold">County not found</h1>
        <p className="mt-2 text-sm text-quiet">
          The county code &ldquo;{String(code)}&rdquo; could not be found. Please check and try again.
        </p>
      </div>
    );
  }

  const counts = listings.reduce<Record<number, number>>((acc, item) => {
    acc[item.zoneId] = (acc[item.zoneId] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <div className="p-6">
      <PageHero
        className="mb-6"
        size="sm"
        eyebrow="County"
        icon={<MapPin className="h-3 w-3" />}
        title={`${county.name} County`}
        sub="One of Kenya's 47 counties on PataKaribu."
      />

      <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-3">
        {zonesList.map((zone) => (
          <Link
            key={zone.id}
            href={zone.slug ? `/zone/${zone.slug}` : "/"}
            className="rounded-(--radius-md) border border-edge p-4 transition hover:bg-mist/60"
          >
            <h2 className="font-display font-bold">{zone.name}</h2>
            <p className="text-xs text-quiet">{zone.slug}</p>
            <p className="mt-1 text-xs text-quiet">Listings: {counts[zone.id] ?? 0}</p>
          </Link>
        ))}
        {zonesList.length === 0 && (
          <p className="text-sm text-quiet">No zones linked to this county yet.</p>
        )}
      </div>

      <div className="space-y-4">
        <h2 className="font-display text-lg font-extrabold">Listings in this county</h2>
        {listings.length === 0 && (
          <p className="text-sm text-quiet">
            No listings in this county yet. <Link href="/" className="font-bold">Browse all listings</Link>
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
