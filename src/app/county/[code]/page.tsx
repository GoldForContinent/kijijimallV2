"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { db } from "@/db/index";
import { counties, type County } from "@/db/schema/counties";
import { zones } from "@/db/schema/zones";
import { getZonesByCounty } from "@/lib/utils";

export default function CountyPage() {
  const { code } = useParams<{ code: string }>();
  const [county, setCounty] = useState<County | null>(null);
  const [zonesList, setZonesList] = useState([]);
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!code) {
      setLoading(false);
      return;
    }

    // Find county by code
    fetch(`/api/county-details?code=${code}`).then(async (res) => {
      const data = await res.json();
      if (data.county) {
        setCounty(data.county);
        // Fetch zones for this county
        if (data.county.id) {
          const zonesData = await getZonesByCounty(data.county.id);
          setZonesList(zonesData);
        }
      }
    });
  }, [code]);

  useEffect(() => {
    if (!county?.id) {
      setLoading(false);
      return;
    }

    // Fetch listings for zones in this county
    fetch(`/api/county-listings?countyId=${county.id}`).then((res) =>
      res.json().then(setListings)
    );
  }, [county.id]);

  if (loading || !county) {
    return (
      <div className="p-6">
        <h2 className="text-2xl font-bold mb-4">County Not Found</h2>
        <p className="text-body">
          The county code "{code}" could not be found. Please check and try again.
        </p>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="mb-6">
        <h2 className="text-2xl font-bold mb-2">
          {county.name} County
        </h2>
        <p className="text-quiet text-lg">
          One of {counties.length} counties in the platform
        </p>
      </div>

      {/* Zones list */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-6">
        {zonesList.map((zone) => (
          <div
            key={zone.id}
            className="p-4 border rounded hover:bg-surface/5 transition"
          >
            <h3 className="font-bold text-primary">{zone.name}</h3>
            <p className="text-quient text-sm">{zone.slug}</p>
            <p className="text-xs text-quiet">
              Listings: {listingCountByZone[zone.id] || 0}
            </p>
          </div>
        ))}
      </div>

      {/* Listings */}
      <div className="space-y-4">
        {listings.length === 0 && (
          <div className="empty-state">
            <p className="text-quiet">
              No listings in this county yet. <a href="/">Browse all listings</a>
            </p>
          </div>
        )}
        {listings.map((listing) => (
          <div key={listing.id} className="p-4 border rounded">
            <h3 className="font-bold">{listing.title}</h3>
            <p className="text-quiet text-sm">{listing.kind}</p>
            <p className="text-primary">
              {listing.price ? `Ksh ${listing.price}` : "Contact for price"}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

// Helper mapping for demo
const listingCountByZone: Record<number, number> = {
  1: 12,
  2: 5,
};