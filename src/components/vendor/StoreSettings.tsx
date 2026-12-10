"use client";

import { useState, useEffect } from "react";
import { Image as ImageIcon, Megaphone, Clock, CreditCard, Plus, X, Loader2, Save, Upload } from "lucide-react";
import { Card, Button, Field, inputCls } from "@/components/ui";
import { cn } from "@/lib/utils";
import type { Act, VStore } from "./shared";

interface StoreSettingsProps {
  store: VStore;
  storeSlug: string;
  act: Act;
}

export function StoreSettings({ store, storeSlug, act }: StoreSettingsProps) {
  const [tab, setTab] = useState<"payment" | "photos" | "announcements" | "hours">("payment");
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Photos state
  const [photos, setPhotos] = useState<Array<{ id: number; image: string; caption: string | null }>>([]);
  const [newPhotoUrl, setNewPhotoUrl] = useState("");
  const [newPhotoCaption, setNewPhotoCaption] = useState("");

  // Announcements state
  const [announcements, setAnnouncements] = useState<Array<{ id: number; title: string; message: string; priority: number }>>([]);
  const [newTitle, setNewTitle] = useState("");
  const [newMessage, setNewMessage] = useState("");
  const [newPriority, setNewPriority] = useState(0);

  // Hours state
  const [hours, setHours] = useState<Array<{ day: string; open: string; close: string; isClosed: boolean }>>([]);

  // Payment details shown to customers at checkout
  const [payment, setPayment] = useState({
    paymentProvider: store.paymentProvider || "till",
    mpesaTill: store.mpesaTill || "",
    paybillNumber: store.paybillNumber || "",
    paymentAccountNumber: store.paymentAccountNumber || "",
    paymentBankName: store.paymentBankName || "",
    paymentAccountName: store.paymentAccountName || "",
    paymentInstructions: store.paymentInstructions || "",
  });

  useEffect(() => {
    let active = true;
    const run = async () => {
      try {
        const [photosRes, announcementsRes, hoursRes] = await Promise.all([
          fetch(`/api/store/${storeSlug}/photos`),
          fetch(`/api/store/${storeSlug}/announcements`),
          fetch(`/api/store/${storeSlug}/hours`),
        ]);

        const photosData = await photosRes.json();
        const announcementsData = await announcementsRes.json();
        const hoursData = await hoursRes.json();
        if (!active) return;

        if (photosData.ok) setPhotos(photosData.photos);
        if (announcementsData.ok) setAnnouncements(announcementsData.announcements);
        if (hoursData.ok && Array.isArray(hoursData.hours)) setHours(hoursData.hours);
      } catch {
        if (active) setToast("Failed to load data");
      } finally {
        if (active) setLoading(false);
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, [storeSlug]);

  const addPhoto = async () => {
    if (!newPhotoUrl) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/store/${storeSlug}/photos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: newPhotoUrl, caption: newPhotoCaption }),
      });
      const data = await res.json();
      if (data.ok) {
        setPhotos([...photos, data.photo]);
        setNewPhotoUrl("");
        setNewPhotoCaption("");
        setToast("Photo added");
      } else {
        setToast(data.error || "Failed to add photo");
      }
    } catch {
      setToast("Network error");
    } finally {
      setLoading(false);
    }
  };

  const deletePhoto = async (id: number) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/store/${storeSlug}/photos?id=${id}`, { method: "DELETE" });
      const data = await res.json();
      if (data.ok) {
        setPhotos(photos.filter((p) => p.id !== id));
        setToast("Photo deleted");
      } else {
        setToast(data.error || "Failed to delete photo");
      }
    } catch {
      setToast("Network error");
    } finally {
      setLoading(false);
    }
  };

  const addAnnouncement = async () => {
    if (!newTitle || !newMessage) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/store/${storeSlug}/announcements`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: newTitle, message: newMessage, priority: newPriority }),
      });
      const data = await res.json();
      if (data.ok) {
        setAnnouncements([...announcements, data.announcement]);
        setNewTitle("");
        setNewMessage("");
        setNewPriority(0);
        setToast("Announcement added");
      } else {
        setToast(data.error || "Failed to add announcement");
      }
    } catch {
      setToast("Network error");
    } finally {
      setLoading(false);
    }
  };

  const deleteAnnouncement = async (id: number) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/store/${storeSlug}/announcements?id=${id}`, { method: "DELETE" });
      const data = await res.json();
      if (data.ok) {
        setAnnouncements(announcements.filter((a) => a.id !== id));
        setToast("Announcement deleted");
      } else {
        setToast(data.error || "Failed to delete announcement");
      }
    } catch {
      setToast("Network error");
    } finally {
      setLoading(false);
    }
  };

  const updateHours = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/store/${storeSlug}/hours`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hours }),
      });
      const data = await res.json();
      if (data.ok) {
        setToast("Hours saved");
      } else {
        setToast(data.error || "Failed to save hours");
      }
    } catch {
      setToast("Network error");
    } finally {
      setLoading(false);
    }
  };

  const savePayment = async () => {
    setLoading(true);
    try {
      const ok = await act("storeUpdate", {
        tagline: store.tagline,
        deliveryFee: store.deliveryFee,
        minOrder: store.minOrder,
        prepMinutes: store.prepMinutes,
        ...payment,
      });
      setToast(ok ? "Payment details saved" : "Could not save payment details");
    } catch {
      setToast("Network error");
    } finally {
      setLoading(false);
    }
  };

  const pending = !store.isVerified || store.status !== "approved";
  return (
    <div className="space-y-4">
      {pending && (
        <div className="rounded-(--radius-md) border border-amber-300 bg-amber-50 px-4 py-3 dark:border-amber-500/30 dark:bg-amber-500/10">
          <p className="text-sm font-extrabold">Store pending verification</p>
          <p className="mt-0.5 text-xs text-quiet">You can save your details and products now. You can open the store to customers after admin approval.</p>
        </div>
      )}
      <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1">
        <button
          onClick={() => setTab("payment")}
          className={cn(
            "tap flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold transition",
            tab === "payment" ? "bg-ink text-white" : "border border-edge text-body/70 hover:bg-mist/60"
          )}
        >
          <CreditCard className="h-3.5 w-3.5" /> Payment
        </button>
        <button
          onClick={() => setTab("photos")}
          className={cn(
            "tap flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold transition",
            tab === "photos" ? "bg-ink text-white" : "border border-edge text-body/70 hover:bg-mist/60"
          )}
        >
          <ImageIcon className="h-3.5 w-3.5" /> Photos
        </button>
        <button
          onClick={() => setTab("announcements")}
          className={cn(
            "tap flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold transition",
            tab === "announcements" ? "bg-ink text-white" : "border border-edge text-body/70 hover:bg-mist/60"
          )}
        >
          <Megaphone className="h-3.5 w-3.5" /> Announcements
        </button>
        <button
          onClick={() => setTab("hours")}
          className={cn(
            "tap flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold transition",
            tab === "hours" ? "bg-ink text-white" : "border border-edge text-body/70 hover:bg-mist/60"
          )}
        >
          <Clock className="h-3.5 w-3.5" /> Hours
        </button>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="anim-spin h-6 w-6" />
        </div>
      )}

      {tab === "payment" && (
        <Card className="p-5">
          <h3 className="font-display text-base font-extrabold">Payment details</h3>
          <p className="mt-1 text-xs text-quiet">
            Customers see these details at checkout and pay you directly. Check every payment in your own statement before
            accepting an order.
          </p>

          <div className="mt-4 space-y-3">
            <Field label="Payment method">
              <select
                value={payment.paymentProvider}
                onChange={(e) => setPayment({ ...payment, paymentProvider: e.target.value })}
                className={inputCls}
              >
                <option value="till">M-Pesa till</option>
                <option value="paybill">M-Pesa paybill</option>
                <option value="bank">Bank transfer</option>
              </select>
            </Field>

            {payment.paymentProvider === "till" && (
              <Field label="Till number">
                <input
                  value={payment.mpesaTill}
                  onChange={(e) => setPayment({ ...payment, mpesaTill: e.target.value })}
                  placeholder="e.g. 5123456"
                  className={inputCls}
                />
              </Field>
            )}

            {payment.paymentProvider === "paybill" && (
              <>
                <Field label="Paybill number">
                  <input
                    value={payment.paybillNumber}
                    onChange={(e) => setPayment({ ...payment, paybillNumber: e.target.value })}
                    placeholder="e.g. 247247"
                    className={inputCls}
                  />
                </Field>
                <Field label="Account number customers should use">
                  <input
                    value={payment.paymentAccountNumber}
                    onChange={(e) => setPayment({ ...payment, paymentAccountNumber: e.target.value })}
                    placeholder="e.g. your order or phone number"
                    className={inputCls}
                  />
                </Field>
              </>
            )}

            {payment.paymentProvider === "bank" && (
              <>
                <Field label="Bank name">
                  <input
                    value={payment.paymentBankName}
                    onChange={(e) => setPayment({ ...payment, paymentBankName: e.target.value })}
                    placeholder="e.g. Equity"
                    className={inputCls}
                  />
                </Field>
                <Field label="Account number">
                  <input
                    value={payment.paymentAccountNumber}
                    onChange={(e) => setPayment({ ...payment, paymentAccountNumber: e.target.value })}
                    placeholder="Account number"
                    className={inputCls}
                  />
                </Field>
              </>
            )}

            <Field label="Account name">
              <input
                value={payment.paymentAccountName}
                onChange={(e) => setPayment({ ...payment, paymentAccountName: e.target.value })}
                placeholder="Name shown on the payment message"
                className={inputCls}
              />
            </Field>

            <Field label="Extra payment instructions (optional)">
              <textarea
                value={payment.paymentInstructions}
                onChange={(e) => setPayment({ ...payment, paymentInstructions: e.target.value })}
                placeholder="Anything customers should know before they pay"
                rows={2}
                className={inputCls}
              />
            </Field>

            <Button onClick={savePayment} size="sm" disabled={loading}>
              <Save className="h-3.5 w-3.5" /> Save payment details
            </Button>
          </div>
        </Card>
      )}

      {tab === "photos" && (
        <Card className="p-5">
          <h3 className="font-display text-base font-extrabold">Store Photos</h3>
          <p className="mt-1 text-xs text-quiet">Add photos to showcase your store to customers</p>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {photos.map((photo) => (
              <div key={photo.id} className="relative group">
                <img src={photo.image} alt={photo.caption || "Store photo"} className="h-24 w-full rounded-(--radius-sm) object-cover" />
                <button
                  onClick={() => deletePhoto(photo.id)}
                  className="absolute right-1 top-1 tap flex h-6 w-6 items-center justify-center rounded-full bg-ink/80 text-white opacity-0 transition group-hover:opacity-100"
                >
                  <X className="h-3 w-3" />
                </button>
                {photo.caption && (
                  <p className="mt-1 truncate text-[10px] text-quiet">{photo.caption}</p>
                )}
              </div>
            ))}
          </div>

          <div className="mt-4 border-t border-edge pt-4">
            <Field label="Add new photo">
              <input
                value={newPhotoUrl}
                onChange={(e) => setNewPhotoUrl(e.target.value)}
                placeholder="https://example.com/photo.jpg"
                className={inputCls}
              />
            </Field>
            <Field label="Caption (optional)" className="mt-3">
              <input
                value={newPhotoCaption}
                onChange={(e) => setNewPhotoCaption(e.target.value)}
                placeholder="e.g. Inside the shop"
                className={inputCls}
              />
            </Field>
            <Button onClick={addPhoto} size="sm" className="mt-3" disabled={loading}>
              <Plus className="h-3.5 w-3.5" /> Add photo
            </Button>
          </div>
        </Card>
      )}

      {tab === "announcements" && (
        <Card className="p-5">
          <h3 className="font-display text-base font-extrabold">Announcements</h3>
          <p className="mt-1 text-xs text-quiet">Share promotions, updates, or news with your customers</p>

          <div className="mt-4 space-y-3">
            {announcements.map((announcement) => (
              <div key={announcement.id} className="flex items-start justify-between gap-3 rounded-(--radius-md) border border-edge p-3">
                <div className="flex-1">
                  <p className="text-sm font-bold">{announcement.title}</p>
                  <p className="mt-0.5 text-xs text-quiet">{announcement.message}</p>
                  {announcement.priority >= 3 && (
                    <span className="mt-1 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                      High priority
                    </span>
                  )}
                </div>
                <button
                  onClick={() => deleteAnnouncement(announcement.id)}
                  className="tap text-quiet transition hover:text-danger"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="mt-4 border-t border-edge pt-4">
            <Field label="New announcement">
              <input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. Free delivery this weekend!"
                className={inputCls}
              />
            </Field>
            <Field label="Message" className="mt-3">
              <textarea
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder="Details about the announcement..."
                rows={2}
                className={inputCls}
              />
            </Field>
            <Field label="Priority" className="mt-3">
              <select
                value={newPriority}
                onChange={(e) => setNewPriority(Number(e.target.value))}
                className={inputCls}
              >
                <option value={0}>Normal</option>
                <option value={1}>Medium</option>
                <option value={2}>High</option>
                <option value={3}>Urgent</option>
              </select>
            </Field>
            <Button onClick={addAnnouncement} size="sm" className="mt-3" disabled={loading}>
              <Megaphone className="h-3.5 w-3.5" /> Add announcement
            </Button>
          </div>
        </Card>
      )}

      {tab === "hours" && (
        <Card className="p-5">
          <h3 className="font-display text-base font-extrabold">Operating Hours</h3>
          <p className="mt-1 text-xs text-quiet">Set your weekly opening and closing times</p>

          <div className="mt-4 space-y-2">
            {hours.map((day, idx) => (
              <div key={day.day} className="flex items-center gap-3 rounded-(--radius-md) border border-edge p-3">
                <span className="w-24 text-sm font-semibold">{day.day}</span>
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={day.isClosed}
                    onChange={(e) => {
                      const updated = [...hours];
                      updated[idx].isClosed = e.target.checked;
                      setHours(updated);
                    }}
                    className="h-4 w-4"
                  />
                  Closed
                </label>
                {!day.isClosed && (
                  <>
                    <input
                      type="text"
                      value={day.open}
                      onChange={(e) => {
                        const updated = [...hours];
                        updated[idx].open = e.target.value;
                        setHours(updated);
                      }}
                      placeholder="8:00 AM"
                      className="w-24 rounded-(--radius-sm) border border-edge bg-surface px-2 py-1.5 text-xs"
                    />
                    <span className="text-quiet">to</span>
                    <input
                      type="text"
                      value={day.close}
                      onChange={(e) => {
                        const updated = [...hours];
                        updated[idx].close = e.target.value;
                        setHours(updated);
                      }}
                      placeholder="8:00 PM"
                      className="w-24 rounded-(--radius-sm) border border-edge bg-surface px-2 py-1.5 text-xs"
                    />
                  </>
                )}
              </div>
            ))}
          </div>

          <Button onClick={updateHours} size="sm" className="mt-4" disabled={loading}>
            <Save className="h-3.5 w-3.5" /> Save hours
          </Button>
        </Card>
      )}

      {toast && (
        <div className="fixed bottom-4 right-4 z-[70] rounded-(--radius-lg) bg-surface px-5 py-3 shadow-xl">
          <p className="text-sm font-semibold">{toast}</p>
        </div>
      )}
    </div>
  );
}
