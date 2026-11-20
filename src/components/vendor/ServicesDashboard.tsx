"use client";

import { useEffect, useState } from "react";
import { Plus, Phone, Mail, MapPin, Clock, CheckCircle2, X, RotateCcw, Calendar } from "lucide-react";
import { cn, ksh, timeAgo } from "@/lib/utils";
import { Button, Card, EmptyState } from "@/components/ui";
import { VendorShell } from "./VendorShell";
import type { VData, VOrder, Act } from "./shared";
import { useVendorData } from "./shared";

type Vendor = ReturnType<typeof useVendorData>;

interface ServiceBooking {
  id: number;
  orderNo: string;
  customerName: string;
  customerPhone: string;
  address: string;
  notes: string;
  total: number;
  status: string;
  createdAt: string;
}

export function ServicesDashboard({ vendor }: { vendor: Vendor }) {
  const { data, err, act, sound, setSound, placed, showAlert, ack } = vendor;
  const [tab, setTab] = useState("requests");
  const [loaded, setLoaded] = useState(false);

  const d = data! as VData;
  const bookingRequests = d.orders.filter((o: VOrder) => o.flowType === "listing");
  const pendingRequests = bookingRequests.filter((o: VOrder) => o.status === "placed");
  const acceptedRequests = bookingRequests.filter((o: VOrder) => o.status === "accepted");
  const completedRequests = bookingRequests.filter((o: VOrder) => o.status === "delivered" || o.status === "rejected");

  const tabs = [
    { key: "requests", label: "Requests", icon: <Calendar className="h-4 w-4" />, badge: pendingRequests.length },
    { key: "accepted", label: "Accepted", icon: <CheckCircle2 className="h-4 w-4" />, badge: acceptedRequests.length },
    { key: "completed", label: "Completed", icon: <Clock className="h-4 w-4" />, badge: completedRequests.length },
  ];

  const acceptBooking = (id: number) => {
    act("accept", { orderId: id }).then((ok: boolean) => {
      if (ok) setLoaded(false);
    });
  };

  const rejectBooking = (id: number) => {
    act("reject", { orderId: id }).then((ok: boolean) => {
      if (ok) setLoaded(false);
    });
  };

  const currentList = tab === "requests" ? pendingRequests : tab === "accepted" ? acceptedRequests : completedRequests;

  const alert = showAlert ? (
    <div className="anim-pop rounded-(--radius-md) border border-edge bg-mist p-4">
      <div className="flex items-start gap-3">
        <Calendar className="h-4 w-4" style={{ color: "var(--km-primary)" }} />
        <div>
          <p className="font-display font-extrabold text-sm">New booking: {(d.orders.find((o: VOrder) => o.id === placed?.id) as VOrder | undefined)?.orderNo}</p>
          <p className="text-xs text-quiet mt-0.5">{`${(d.orders.find((o: VOrder) => o.id === placed?.id) as VOrder | undefined)?.customerName}`}</p>
        </div>
        <button onClick={ack} className="mt-2 text-xs font-bold" style={{ color: "var(--km-primary)" }}>
          Dismiss
        </button>
      </div>
    </div>
  ) : null;

  return (
    <VendorShell
      data={d}
      err={err}
      tabs={tabs}
      tab={tab}
      setTab={setTab}
      sound={sound}
      setSound={setSound}
      blurb="Offer a service: set your rates and coverage area. Customers send booking requests, and you accept, schedule, and complete the job yourself. No cart or checkout."
      stats={[
        { icon: <Calendar className="h-3 w-3" />, label: "Pending", value: String(pendingRequests.length) },
        { icon: <CheckCircle2 className="h-3 w-3" />, label: "Accepted", value: String(acceptedRequests.length) },
        { icon: <Clock className="h-3 w-3" />, label: "Completed", value: String(completedRequests.length) },
        { icon: <Phone className="h-3 w-3" />, label: "Total bookings", value: String(bookingRequests.length) },
      ]}
      alert={alert}
    >
      <div className="space-y-4">
        {currentList.map((o: VOrder) => (
          <Card key={o.id} className="flex flex-col overflow-hidden">
            <div className="flex items-center justify-between gap-3 p-4">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="font-extrabold text-sm">{o.orderNo}</h3>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold",
                      o.status === "placed"
                        ? "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"
                        : o.status === "accepted"
                        ? "bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300"
                        : "bg-emerald-100 text-emerald-700",
                    )}
                  >
                    {o.status === "placed" ? "New" : o.status === "accepted" ? "Accepted" : "Done"}
                  </span>
                </div>
                <p className="font-semibold text-sm">{o.customerName}</p>
                <p className="text-[11px] text-quiet">
                  <Mail className="h-3.5 w-3.5 mr-1" /> {o.customerPhone}
                </p>
                {o.address && (
                  <p className="text-[11px] text-quiet">
                    <MapPin className="h-3.5 w-3.5 mr-1" /> {o.address}
                  </p>
                )}
                {o.notes && (
                  <p className="mt-1 text-[11px] text-body/70 italic">“{o.notes}”</p>
                )}
                <p className="mt-1 text-[10px] text-quiet">{timeAgo(o.createdAt)}</p>
              </div>
              <div className="text-right">
                <span className="price font-bold text-lg">{ksh(o.total)}</span>
              </div>
            </div>
            {tab === "requests" && (
              <div className="flex gap-2 p-3 border-t border-edge">
                <Button size="sm" onClick={() => acceptBooking(o.id)} className="flex-1">
                  Accept booking
                </Button>
                <Button size="sm" variant="outline" onClick={() => rejectBooking(o.id)} className="flex-1">
                  Reject
                </Button>
                <button
                  onClick={() => {}}
                  className="tap flex-1 border border-edge bg-surface text-xs font-bold py-2 transition hover:bg-mist"
                >
                  Call customer
                </button>
              </div>
            )}
            {tab !== "requests" && (
              <div className="p-3 border-t border-edge">
                <button
                  onClick={() => {}}
                  className="tap w-full border border-edge bg-surface text-xs font-bold py-2 transition hover:bg-mist"
                >
                  Call customer
                </button>
              </div>
            )}
          </Card>
        ))}
        {currentList.length === 0 && loaded && (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <Calendar className="h-10 w-10 text-body/25" />
            <p className="mt-3 text-sm font-extrabold text-quiet">
              {tab === "requests" ? "No booking requests" : tab === "accepted" ? "No accepted bookings" : "No completed bookings"}
            </p>
            <p className="mt-1 text-xs text-body/50">
              {tab === "requests" ? "Customers will send booking requests here." : ""}
            </p>
          </div>
        )}
      </div>
    </VendorShell>
  );
}
