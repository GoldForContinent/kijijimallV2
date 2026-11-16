"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { db } from "@/db/index";
import { zones, zones as zonesTable, type Zone } from "@/db/schema/zones";
import { counties, type County } from "@/db/schema/counties";
import { getCountyByZone } from "@/lib/utils";

export default function ZonePage() {
  const { slug } = useParams<{ slug: string }>();
  const [zone, setZone] = useState<Zone | null>(null);
  const [county, setCounty] = useState<County | null>(null);
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!slug) {
      setLoading(false);
      return;
    }

    // Find zone by slug
    fetch(`/api/zone-details?slug=${slug}`).then(async (res) => {
      const data = await res.json();
      if (data.zone) {
        setZone(data.zone);
        setCounty(data.county);
      }
    });
  }, [slug]);

  useEffect(() => {
    if (!zone?.id) {
      setLoading(false);
      return;
    }

    // Fetch listings for this zone
    fetch(`/api/zone-listings?zoneId=${zone.id}`).then((res) =>
      res.json().then(setListings)
    );
  }, [zone.id]);

  if (loading || !zone) {
    return (
      <div className="p-6">
        <h2 className="text-2xl font-bold mb-4">Zone Not Found</h2>
        <p className="text-body">
          The zone "{slug}" could not be found. Please check the spelling or
          browse available counties.
        </p>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="mb-6">
        <h2 className="text-2xl font-bold mb-2">
          {zone.name} {county ? `— ${county.name} County` : ""}
        </h2>
        <p className="text-quiet text-lg">
          {county?.name ? `${county.name} County` : "Select a county to view zones"}
        </p>
      </div>

      {/* Zone stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div className="p-4 bg-surface rounded">
          <p className="text-xs text-quiet uppercase tracking-wider">Listings</p>
          <p className="text-3xl font-bold">{listings.length}</p>
        </div>
      </div>

      {/* Listings */}
      <div className="space-y-4">
        {listings.length === 0 && (
          <div className="empty-state">
            <p className="text-quiet">
              No listings in this zone yet. <a href="/">Browse all listings</a>
            </p>
          </div>
        )}
        {listings.map((listing) => (
          <div key={listing.id} className="p-4 border rounded">
            <h3 className="font-bold">{listing.title}</h3>
            <p className="text-quiet text-sm">{listing.kind}</p>
            <p className="text-primary">{listing.price ? `Ksh ${listing.price}` : "Contact for price"}</p>
          </div>
        ))}
      </div>
    </div>
  );
}