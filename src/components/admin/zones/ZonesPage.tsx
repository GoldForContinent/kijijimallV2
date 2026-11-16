import { useState, useEffect, useParams } from "react";
import { db } from "@/db/index";
import { zones, Zone } from "@/db/schema/zones";
import { counties, County } from "@/db/schema/counties";
import { ZoneFormSchema, type ZoneFormValues } from "@/lib/validations";

export default function ZonesPage() {
  const { countyId } = useParams<{ countyId: string }>();
  const [zonesList, setZonesList] = useState<Zone[]>([]);
  const [form, setForm] = useState<ZoneFormValues>({ name: "", slug: "" });
  const [editing, setEditing] = useState<number | null>(null);
  const [countyName, setCountyName] = useState<string>("");

  // Fetch county name
  useEffect(() => {
    fetch(`/api/admin/counties`).then((res) => res.json()).then((counties) => {
      const c = counties.find((c: any) => c.id === parseInt(countyId));
      setCountyName(c ? c.name : "County");
    });
  }, [countyId]);

  // Fetch zones for this county
  useEffect(() => {
    fetch(`/api/admin/counties/${countyId}/zones`).then((res) => res.json()).then(setZonesList);
  }, [countyId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const validated = ZoneFormSchema.parse(form);
      if (editing) {
        await fetch(`/api/admin/counties/${countyId}/zones/${editing}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(validated),
        });
      } else {
        await fetch(`/api/admin/counties/${countyId}/zones`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(validated),
        });
      }
      setForm({ name: "", slug: "" });
      setEditing(null);
      useEffect(() => fetch(`/api/admin/counties/${countyId}/zones`).then((res) => res.json()).then(setZonesList), [countyId]);
    } catch (e) {
      console.error("Validation error:", e);
    }
  };

  return (
    <div className="p-6">
      <h2 className="text-2xl font-bold mb-4">
        Zones for {countyName} County
      </h2>

      <div className="mb-4">
        <form onSubmit={handleSubmit} className="space-y-2">
          <input
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Zone name"
            className="w-full border rounded p-2"
            required
          />
          <input
            value={form.slug}
            onChange={(e) => setForm({ ...form, slug: e.target.value })}
            placeholder="Zone slug (e.g., rafiki)"
            className="w-full border rounded p-2"
            required
          />
          <button type="submit" className="bg-green-600 text-white px-4 py-2 rounded">
            {editing ? "Update" : "Add Zone"}
          </button>
        </form>
      </div>

      <div className="mt-6 overflow-x-auto">
        <table className="min-w-full bordered rounded">
          <thead>
            <tr className="bg-gray-100">
              <th className="p-3">Name</th>
              <th className="p-3">Slug</th>
              <th className="p-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {zonesList.map((zone) => (
              <tr key={zone.id} className="hover:bg-gray-50">
                <td className="p-3">{zone.name}</td>
                <td className="p-3">{zone.slug}</td>
                <td className="p-3">
                  <button
                    onClick={() => setEditing(zone.id)}
                    className="mr-2 text-blue-600 underline"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => alert("Delete zone")}
                    className="text-red-600 underline"
                  >
                    Delete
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