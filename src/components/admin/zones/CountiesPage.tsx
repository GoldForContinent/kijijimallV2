"use client";

import { useEffect, useState } from "react";
import { CountyFormSchema, type CountyFormValues } from "@/lib/validations";

interface CountyRow {
  id: number;
  name: string | null;
  code: string | null;
}

export default function CountiesPage() {
  const [counties, setCounties] = useState<CountyRow[]>([]);
  const [form, setForm] = useState<CountyFormValues>({ name: "", code: "" });
  const [editing, setEditing] = useState<number | null>(null);
  const [showModal, setShowModal] = useState(false);

  const load = async () => {
    try {
      const res = await fetch("/api/admin/counties");
      const data = await res.json();
      setCounties(Array.isArray(data) ? data : data.counties ?? []);
    } catch {
      /* keep the last good list on screen */
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const validated = CountyFormSchema.parse(form);
      const res = await fetch(editing ? `/api/admin/counties/${editing}` : "/api/admin/counties", {
        method: editing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validated),
      });
      if (!res.ok) throw new Error("Could not save county");
      setForm({ name: "", code: "" });
      setEditing(null);
      setShowModal(false);
      await load();
    } catch (err) {
      console.error("Validation error:", err);
    }
  };

  return (
    <div className="p-6">
      <h2 className="font-display text-2xl font-extrabold">Manage Counties</h2>

      <div className="mb-4">
        <form onSubmit={handleSubmit} className="space-y-2">
          <input
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="County name"
            className="w-full rounded-(--radius-sm) border border-edge p-2"
            required
          />
          <input
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value })}
            placeholder="County code (e.g., NBI)"
            className="w-full rounded-(--radius-sm) border border-edge p-2"
            required
          />
          <button type="submit" className="rounded-full bg-ink px-4 py-2 text-white">
            {editing ? "Update" : "Add County"}
          </button>
        </form>
      </div>

      <div className="mt-6 overflow-x-auto">
        <table className="min-w-full">
          <thead>
            <tr>
              <th className="p-3 text-left">Name</th>
              <th className="p-3 text-left">Code</th>
              <th className="p-3 text-left">Actions</th>
            </tr>
          </thead>
          <tbody>
            {counties.map((county) => (
              <tr key={county.id} className="border-t border-edge">
                <td className="p-3">{county.name}</td>
                <td className="p-3">{county.code}</td>
                <td className="p-3">
                  <button onClick={() => setEditing(county.id)} className="mr-2 underline">
                    Edit
                  </button>
                  <button onClick={() => setShowModal(true)} className="underline">
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {showModal && (
        <p className="mt-4 text-sm text-quiet">Deletion needs admin confirmation — use the admin API.</p>
      )}
    </div>
  );
}
