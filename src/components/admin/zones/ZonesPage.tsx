"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { ZoneFormSchema, type ZoneFormValues } from "@/lib/validations";

interface ZoneRow {
  id: number;
  name: string | null;
  slug: string | null;
}

export default function ZonesPage() {
  const { countyId } = useParams<{ countyId: string }>();
  const [zonesList, setZonesList] = useState<ZoneRow[]>([]);
  const [form, setForm] = useState<ZoneFormValues>({ name: "", slug: "" });
  const [editing, setEditing] = useState<number | null>(null);
  const [countyName, setCountyName] = useState("County");

  const load = async () => {
    if (!countyId) return;
    try {
      const [countiesRes, zonesRes] = await Promise.all([
        fetch("/api/admin/counties"),
        fetch(`/api/admin/counties/${countyId}/zones`),
      ]);
      const countiesData = await countiesRes.json();
      const list: Array<{ id: number; name: string | null }> = Array.isArray(countiesData)
        ? countiesData
        : countiesData.counties ?? [];
      const match = list.find((c) => c.id === Number(countyId));
      if (match) setCountyName(match.name ?? "County");

      const zonesData = await zonesRes.json();
      setZonesList(Array.isArray(zonesData) ? zonesData : zonesData.zones ?? []);
    } catch {
      /* keep the last good list on screen */
    }
  };

  useEffect(() => {
    void load();
  }, [countyId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!countyId) return;
    try {
      const validated = ZoneFormSchema.parse(form);
      const url = editing
        ? `/api/admin/counties/${countyId}/zones/${editing}`
        : `/api/admin/counties/${countyId}/zones`;
      const res = await fetch(url, {
        method: editing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validated),
      });
      if (!res.ok) throw new Error("Could not save zone");
      setForm({ name: "", slug: "" });
      setEditing(null);
      await load();
    } catch (err) {
      console.error("Validation error:", err);
    }
  };

  return (
    <div className="p-6">
      <h2 className="font-display text-2xl font-extrabold">Zones for {countyName}</h2>

      <div className="mb-4">
        <form onSubmit={handleSubmit} className="space-y-2">
          <input
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Zone name"
            className="w-full rounded-(--radius-sm) border border-edge p-2"
            required
          />
          <input
            value={form.slug}
            onChange={(e) => setForm({ ...form, slug: e.target.value })}
            placeholder="Zone slug (e.g., rafiki)"
            className="w-full rounded-(--radius-sm) border border-edge p-2"
            required
          />
          <button type="submit" className="rounded-full bg-ink px-4 py-2 text-white">
            {editing ? "Update" : "Add Zone"}
          </button>
        </form>
      </div>

      <div className="mt-6 overflow-x-auto">
        <table className="min-w-full">
          <thead>
            <tr>
              <th className="p-3 text-left">Name</th>
              <th className="p-3 text-left">Slug</th>
              <th className="p-3 text-left">Actions</th>
            </tr>
          </thead>
          <tbody>
            {zonesList.map((zone) => (
              <tr key={zone.id} className="border-t border-edge">
                <td className="p-3">{zone.name}</td>
                <td className="p-3">{zone.slug}</td>
                <td className="p-3">
                  <button onClick={() => setEditing(zone.id)} className="mr-2 underline">
                    Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
