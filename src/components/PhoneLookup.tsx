"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Phone, Search } from "lucide-react";
import { Button } from "./ui";

export function PhoneLookup() {
  const [phone, setPhone] = useState("");
  const router = useRouter();

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const d = phone.replace(/\D/g, "");
        if (d.length >= 9) router.push(`/orders?phone=${d}`);
      }}
      className="flex gap-2"
    >
      <div className="group relative flex-1">
        <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-faint transition group-focus-within:text-(--km-primary)" />
        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          inputMode="tel"
          placeholder="0722 123 456"
          className="w-full rounded-full border border-edge bg-surface py-3 pl-10 pr-4 text-sm outline-none transition placeholder:text-faint focus:border-(--km-primary)/50"
          aria-label="Phone number"
        />
      </div>
      <Button type="submit" variant="ink" size="lg">
        <Search className="h-4 w-4" /> Find
      </Button>
    </form>
  );
}
