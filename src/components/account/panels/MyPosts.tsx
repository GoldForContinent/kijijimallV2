"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { User2, MapPin, Heart, Package, Bell, Settings, LogOut, ChevronRight, Phone, Mail, Star, X, Store, Building, Bike, ShieldCheck, Menu, Plus, Flag, CalendarDays, Check, Loader2, KeyRound, Trash2, Eye, EyeOff, Lock } from "lucide-react";
import { Badge, Button, Card, Field, Notice, inputCls } from "@/components/ui";
import { cn } from "@/lib/utils";
import { formatDob, isAdultDob, isValidEmail, maxDobForAdult, SEX_OPTIONS } from "@/lib/identity";
import { useCart } from "@/components/cart/CartContext";
import { useWishlist } from "@/components/wishlist/WishlistContext";
import type { ProfileUser } from "../accountTypes";


interface Listing {
  id: number;
  title: string;
  description: string | null;
  price: number;
  kind: string;
  category: string;
  condition: string;
  image: string | null;
  isNegotiable: boolean;
  isActive: boolean;
  isSold: boolean;
  createdAt: Date;
}

export function MyPosts({ userId, phone, name }: { userId: number; phone: string; name: string }) {
  const [posts, setPosts] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [openForm, setOpenForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [form, setForm] = useState({
    title: "",
    description: "",
    price: "",
    category: "Other",
    condition: "Used",
    image: "",
    isNegotiable: false,
    sellerPhone: phone,
    sellerName: name,
  });

  useEffect(() => {
    loadPosts();
  }, []);

  async function loadPosts() {
    setLoading(true);
    try {
      const res = await fetch("/api/my-posts");
      const data = await res.json();
      if (data.ok) setPosts(data.posts);
    } catch {
      setToast("Failed to load your posts");
    } finally {
      setLoading(false);
    }
  }

  async function deletePost(id: number) {
    if (!window.confirm("Delete this post?")) return;
    const res = await fetch(`/api/my-posts/${id}`, { method: "DELETE" });
    if (res.ok) {
      setPosts(posts.filter((p) => p.id !== id));
      setToast("Post deleted");
    } else {
      setToast("Failed to delete post");
    }
  }

  async function createPost(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setToast(null);
    try {
      const res = await fetch("/api/listings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setToast(data.error ?? "Could not create post");
        return;
      }
      setOpenForm(false);
      setForm({ title: "", description: "", price: "", category: "Other", condition: "Used", image: "", isNegotiable: false, sellerPhone: phone, sellerName: name });
      await loadPosts();
      setToast("Post listed â€” neighbours can contact you");
    } catch {
      setToast("Network error â€” check your connection");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-lg font-extrabold">My posts</h2>
        <Button size="sm" onClick={() => setOpenForm(true)}>
          <Plus className="h-4 w-4" /> New post
        </Button>
      </div>
      <p className="text-sm text-quiet">
        Post things you are selling â€” neighbours can call or WhatsApp you directly. PataKaribu is not party to the deal.
      </p>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-transparent border-t-current" />
        </div>
      ) : posts.length === 0 ? (
        <Card className="p-8 text-center">
          <Flag className="mx-auto h-10 w-10 text-faint" />
          <h3 className="mt-3 font-display text-lg font-extrabold">No posts yet</h3>
          <p className="mt-1 text-sm text-quiet">Tap â€œNew postâ€ to list something you are selling.</p>
        </Card>
      ) : (
        <div className="grid gap-4">
          {posts.map((p) => (
            <div key={p.id} className="rounded-(--radius-md) border border-edge p-4 bg-surface flex items-center gap-3 group hover:border-(--km-primary)/40">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-(--radius-md) bg-mist overflow-hidden">
                {p.image ? (
                  <img src={p.image} alt={p.title} className="h-full w-full object-cover" />
                ) : (
                  <Flag className="h-8 w-8 text-faint" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold truncate">{p.title}</p>
                <p className="text-[11px] text-quiet truncate">{p.category} Â· {p.condition} Â· KSh {p.price}</p>
                <div className="mt-2 flex items-center gap-2">
                  <span className={`text-[10px] font-bold rounded-full px-2 py-0.5 ${p.isSold ? "bg-rose-50 text-rose-700 dark:bg-rose-500/20 dark:text-rose-400" : "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400"}`}>
                    {p.isSold ? "Sold" : p.isActive ? "Active" : "Inactive"}
                  </span>
                  {p.isNegotiable && <span className="text-[10px] font-bold text-amber-700 bg-amber-50 dark:bg-amber-500/20 px-2 py-0.5 rounded-full">Negotiable</span>}
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => deletePost(p.id)}
                  className="tap text-quiet transition hover:text-danger"
                  aria-label="Delete post"
                >
                  <Flag className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {toast && (
        <div className="fixed bottom-4 right-4 z-[70] rounded-(--radius-lg) bg-surface px-5 py-3 shadow-xl">
          <p className="text-sm font-semibold">{toast}</p>
        </div>
      )}

      {/* new-post form */}
      {openForm && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={() => setOpenForm(false)}>
          <div className="relative z-[90] w-full max-w-md bg-surface rounded-(--radius-lg) p-5 shadow-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-extrabold">New post</h3>
              <Button size="sm" onClick={() => setOpenForm(false)} className="text-quiet transition hover:text-body">
                <X className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-xs text-quiet mb-4">Neighbours can contact you by phone/WhatsApp. We are not party to the deal.</p>
            <form onSubmit={createPost} className="space-y-3">
              <Field label="Title">
                <input
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Gas cooker, 2 burner"
                  className={inputCls}
                  required
                />
              </Field>
              <Field label="Description">
                <textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="What condition is it in? Any details buyers should know?"
                  rows={3}
                  className={inputCls}
                />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Price (KSh)">
                  <input
                    type="number"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    placeholder="e.g. 2500"
                    className={inputCls}
                    required
                  />
                </Field>
                <Field label="Category">
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className={inputCls}
                  >
                    <option value="Other">Other</option>
                    <option value="Electronics">Electronics</option>
                    <option value="Furniture">Furniture</option>
                    <option value="Clothes">Clothes</option>
                    <option value="Books">Books</option>
                    <option value="Home &amp; Kitchen">Home &amp; Kitchen</option>
                    <option value="Services">Services</option>
                  </select>
                </Field>
              </div>
              <Field label="Condition">
                <select
                  value={form.condition}
                  onChange={(e) => setForm({ ...form, condition: e.target.value })}
                  className={inputCls}
                >
                  <option value="Used">Used</option>
                  <option value="Like new">Like new</option>
                  <option value="New">New</option>
                </select>
              </Field>
              <Field label="Image URL (optional)">
                <input
                  value={form.image}
                  onChange={(e) => setForm({ ...form, image: e.target.value })}
                  placeholder="https://example.com/photo.jpg"
                  className={inputCls}
                />
              </Field>
              <div className="flex items-center gap-2">
                <input
                  id="negotiable"
                  type="checkbox"
                  checked={form.isNegotiable}
                  onChange={(e) => setForm({ ...form, isNegotiable: e.target.checked })}
                  className="h-4 w-4"
                />
                <label htmlFor="negotiable" className="text-sm font-semibold">
                  Price negotiable
                </label>
              </div>
              <Field label="Contact phone">
                <input
                  value={form.sellerPhone}
                  onChange={(e) => setForm({ ...form, sellerPhone: e.target.value })}
                  placeholder="0722 123 456"
                  className={inputCls}
                  required
                />
              </Field>
              <Field label="Your name">
                <input
                  value={form.sellerName}
                  onChange={(e) => setForm({ ...form, sellerName: e.target.value })}
                  placeholder="Achieng Omondi"
                  className={inputCls}
                  required
                />
              </Field>
              <Button type="submit" size="lg" full disabled={submitting}>
                {submitting ? (
                  <span className="flex items-center gap-2">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-transparent border-t-current" />
                    Listingâ€¦
                  </span>
                ) : (
                  "List item"
                )}
              </Button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

