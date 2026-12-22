import "server-only";

import { createClient } from "@/lib/supabase/server";

// R · R-25 · Panelde bekleyen stüdyo rezervasyon istekleri (en eskisi üstte).
// Kaynak: gunluk.panel_pending_studio_bookings() (divizyon-veri, 20261221200000_gunluk_studyo_onay.sql); izni olmayanı
// (gunluk / studio_bookings / update) veritabanı 42501 ile reddeder. Üretilen DB tipleri henüz yok; satır tipi elle yazıldı.

export type PendingStudioBooking = {
  booking_id: string;
  room_name: string;
  user_id: string;
  person_name: string;
  starts_at: string;
  ends_at: string;
  purpose: string;
  requested_at: string;
};

export async function fetchPendingStudioBookings(): Promise<PendingStudioBooking[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.schema("gunluk").rpc("panel_pending_studio_bookings");
  if (error) {
    console.error("Panel: bekleyen stüdyo istekleri okunamadı", { code: error.code, message: error.message });
    throw new Error("Bekleyen rezervasyon istekleri okunamadı.");
  }
  return (data ?? []) as PendingStudioBooking[];
}

const dayFormat = new Intl.DateTimeFormat("tr-TR", {
  weekday: "short",
  day: "numeric",
  month: "long",
  timeZone: "Europe/Istanbul",
});
const timeFormat = new Intl.DateTimeFormat("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" });
const requestedFormat = new Intl.DateTimeFormat("tr-TR", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Istanbul",
});

/** "Pzt 22 Aralık · 10:00–11:00" (İstanbul saati). */
export function formatSlot(startsAt: string, endsAt: string): string {
  return `${dayFormat.format(new Date(startsAt))} · ${timeFormat.format(new Date(startsAt))}–${timeFormat.format(new Date(endsAt))}`;
}

export function formatRequestedAt(timestamp: string): string {
  return requestedFormat.format(new Date(timestamp));
}
