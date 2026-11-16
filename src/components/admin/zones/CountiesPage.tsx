import { useState, useEffect } from "react";
import { db } from "@/db/index";
import { counties, County } from "@/db/schema/counties";
import { CountyFormSchema, type CountyFormValues } from "@/lib/validations";

export default function CountiesPage() {
  const [counties, setCounties] = useState<County[]>([]);
  const [form, setForm] = useState<CountyFormValues>({ name: "", code: "" });
  const [editing, setEditing] = useState<number | null>(null);
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    fetch("/api/admin/counties").then((res) => res.json()).then(setCounties);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const validated = CountyFormSchema.parse(form);
      if (editing) {
        await fetch(`/api/admin/counties/${editing}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(validated),
        });
      } else {
        await fetch("/api/admin/counties", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(validated),
        });
      }
      setForm({ name: "", code: "" });
      setEditing(null);
      setShowModal(false);
      useEffect(() => fetch("/api/admin/counties").then((res) => res.json()).then(setCounties), []);
    } catch (e) {
      console.error("Validation error:", e);
    }
  };

  return (
    <div className="p-6">
      <h2 className="text-2xl font-bold mb-4">Manage Counties</h2>

      <div className="mb-4">
        <form onSubmit={handleSubmit} className="space-y-2">
          <input
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="County name"
            className="w-full border rounded p-2"
            required
          />
          <input
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value })}
            placeholder="County code (e.g., NBI)"
            className="w-full border rounded p-2"
            required
          />
          <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded">
            {editing ? "Update" : "Add County"}
          </button>
        </form>
      </div>

      <div className="mt-6 overflow-x-auto">
        <table className="min-w-full bordered rounded">
          <thead>
            <tr className="bg-gray-100">
              <th className="p-3">Name</th>
              <th className="p-3">Code</th>
              <th className="p-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {counties.map((county) => (
              <tr key={county.id} className="hover:bg-gray-50">
                <td className="p-3">{county.name}</td>
                <td className="p-3">{county.code}</td>
                <td className="p-3">
                  <button
                    onClick={() => setEditing(county.id)}
                    className="mr-2 text-blue-600 underline"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => alert("Delete county")}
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