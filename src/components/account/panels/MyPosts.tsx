"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { User2, MapPin, Heart, Package, Bell, Settings, LogOut, ChevronRight, Phone, Mail, Star, X, Store, Building, Bike, ShieldCheck, Menu, Plus, Flag, CalendarDays, Check, Loader2, KeyRound, Trash2, Eye, EyeOff, Lock } from "lucide-react";
import { Button, Card } from "@/components/ui";
import { Img } from "@/components/Img";
import { cn } from "@/lib/utils";
import { formatDob, isAdultDob, isValidEmail, maxDobForAdult, SEX_OPTIONS } from "@/lib/identity";
import { useCart } from "@/components/cart/CartContext";
import { useWishlist } from "@/components/wishlist/WishlistContext";
import type { ProfileUser } from "../accountTypes";
import { PostForm } from "@/components/community/Community";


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
  const [toast, setToast] = useState<string | null>(null);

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

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-lg font-extrabold">My posts</h2>
        <Button size="sm" onClick={() => setOpenForm(true)}>
          <Plus className="h-4 w-4" /> New post
        </Button>
      </div>
      <p className="text-sm text-quiet">
        Post things you are selling. Neighbours can call or WhatsApp you directly. PataKaribu is not part of the deal.
      </p>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-transparent border-t-current" />
        </div>
      ) : posts.length === 0 ? (
        <Card className="p-8 text-center">
          <Flag className="mx-auto h-10 w-10 text-faint" />
          <h3 className="mt-3 font-display text-lg font-extrabold">No posts yet</h3>
          <p className="mt-1 text-sm text-quiet">Tap “New post” to list something you are selling.</p>
        </Card>
      ) : (
        <div className="grid gap-4">
          {posts.map((p) => (
            <div key={p.id} className="rounded-(--radius-md) border border-edge p-4 bg-surface flex items-center gap-3 group hover:border-(--km-primary)/40">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-(--radius-md) bg-mist overflow-hidden">
                {p.image ? (
                  <Img src={p.image} alt={p.title} className="h-full w-full" imgClassName="object-cover" />
                ) : (
                  <Flag className="h-8 w-8 text-faint" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold truncate">{p.title}</p>
                <p className="text-[11px] text-quiet truncate">{p.category} · {p.condition} · KSh {p.price}</p>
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

      {/* new-post form uses the same admin-managed categories as the marketplace */}
      {openForm && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={() => setOpenForm(false)}>
          <div className="relative z-[90] w-full max-w-2xl bg-surface rounded-(--radius-lg) p-3 shadow-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-2 pt-1">
              <h3 className="font-display text-lg font-extrabold">New post</h3>
              <Button size="sm" variant="outline" onClick={() => setOpenForm(false)} aria-label="Close new post form">
                <X className="h-4 w-4" />
              </Button>
            </div>
            <PostForm
              onPosted={() => {
                setOpenForm(false);
                void loadPosts();
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

