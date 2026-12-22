import "server-only";

import { isAuthSessionMissingError } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { AttendanceStatus, CheckinPoint, EventItem, RosterItem } from "@/lib/event-attendance";
import { LOGIN_PATH } from "@/lib/panel-access";
import { createClient } from "@/lib/supabase/server";

// 03 · GNL-6.4-T2 · Panelde etkinlik katılımı: QR tanımlama ve gösterme, katılımcı listesi, Online / Mazeretli.
// Kimin neyi yapabileceği izinlerden gelir (divizyon-veri 20261211050510):
//   event_checkin/update ....... QR'ı tanımlar, gösterir, yeniler → Program ekibi, Direktörlük
//   attendance_manual/update ... Online ve Mazeretli işaretler     → Program ekibi
//   attendance_all/read ........ bütün katılımı okur                → Program ekibi, Direktörlük
// Direktörlük kişi bazlı veri görmez (AGENTS.md): katılımcı listesi yalnız işaretleme izni olana (Program ekibi)
// gösterilir; Direktörlük yalnız QR bölümünü görür. Asıl koruma veritabanındadır; bu kontroller doğru ekranı
// göstermek içindir.

export type EventAttendanceAccess =
  | { status: "allowed"; canManageQr: boolean; canSeeRoster: boolean }
  | { status: "denied" };

type Supabase = Awaited<ReturnType<typeof createClient>>;

const LOAD_ERROR = "Etkinlik katılımı yüklenemedi.";
/** Seçim listesine bugünden kaç gün önceki ve sonraki etkinlikler gelir. */
const EVENT_WINDOW_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

async function hasPermission(supabase: Supabase, resource: string, action: string): Promise<boolean> {
  const { data, error } = await supabase.schema("ortak").rpc("has_permission", {
    p_app: "gunluk",
    p_resource: resource,
    p_action: action,
  });
  if (error) {
    console.error("Panel: yetki kontrolü başarısız", { resource, action, error });
    throw new Error("Yetki kontrolü yapılamadı.");
  }
  return data === true;
}

/** Etkinlik katılımı sayfasına kim girebilir: QR'ı yönetebilen ya da işaretleyebilen. Diğerleri erişim yok görür. */
export const checkEventAttendanceAccess = cache(async (): Promise<EventAttendanceAccess> => {
  const supabase = await createClient();

  // Kimlik Supabase Auth'a doğrulatılır (getUser); çerezdeki oturuma güvenilmez.
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (!user) {
    if (userError && !isAuthSessionMissingError(userError)) {
      console.error("Panel: kullanıcı doğrulanamadı", userError);
    }
    redirect(LOGIN_PATH);
  }

  const [canManageQr, canMark, canReadAll] = await Promise.all([
    hasPermission(supabase, "event_checkin", "update"),
    hasPermission(supabase, "attendance_manual", "update"),
    hasPermission(supabase, "attendance_all", "read"),
  ]);

  const canSeeRoster = canMark && canReadAll;
  return canManageQr || canSeeRoster ? { status: "allowed", canManageQr, canSeeRoster } : { status: "denied" };
});

type EventRow = { id: number; title: string; kind: string; starts_at: string; ends_at: string | null };

const EVENT_COLUMNS = "id, title, kind, starts_at, ends_at";

function toEvent(row: EventRow): EventItem {
  return { id: row.id, title: row.title, kind: row.kind, startsAt: row.starts_at, endsAt: row.ends_at };
}

/** Seçim listesi: bugünden iki hafta önce ile iki hafta sonrası arasındaki etkinlikler, yeniden eskiye. */
export async function fetchEvents(): Promise<EventItem[]> {
  const supabase = await createClient();
  const now = Date.now();

  const { data, error } = await supabase
    .schema("ortak")
    .from("events")
    .select(EVENT_COLUMNS)
    .gte("starts_at", new Date(now - EVENT_WINDOW_DAYS * DAY_MS).toISOString())
    .lte("starts_at", new Date(now + EVENT_WINDOW_DAYS * DAY_MS).toISOString())
    .order("starts_at", { ascending: false })
    .overrideTypes<EventRow[], { merge: false }>();

  if (error) {
    console.error("Panel: etkinlikler okunamadı", error);
    throw new Error(LOAD_ERROR);
  }
  return (data ?? []).map(toEvent);
}

/** Tek etkinlik; yoksa null. */
export async function fetchEvent(eventId: number): Promise<EventItem | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .schema("ortak")
    .from("events")
    .select(EVENT_COLUMNS)
    .eq("id", eventId)
    .maybeSingle()
    .overrideTypes<EventRow, { merge: false }>();

  if (error) {
    console.error("Panel: etkinlik okunamadı", { eventId, error });
    throw new Error(LOAD_ERROR);
  }
  return data ? toEvent(data) : null;
}

type CheckinPointRow = {
  token: string;
  latitude: number;
  longitude: number;
  radius_m: number;
  opens_before_min: number;
  closes_after_min: number;
};

/** Etkinliğin QR kaydı; tanımlı değilse (ya da okuma izni yoksa, RLS) null. */
export async function fetchCheckinPoint(eventId: number): Promise<CheckinPoint | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .schema("gunluk")
    .from("event_checkin_points")
    .select("token, latitude, longitude, radius_m, opens_before_min, closes_after_min")
    .eq("event_id", eventId)
    .maybeSingle()
    .overrideTypes<CheckinPointRow, { merge: false }>();

  if (error) {
    console.error("Panel: QR kaydı okunamadı", { eventId, error });
    throw new Error(LOAD_ERROR);
  }
  if (!data) {
    return null;
  }
  return {
    token: data.token,
    latitude: data.latitude,
    longitude: data.longitude,
    radiusM: data.radius_m,
    opensBeforeMin: data.opens_before_min,
    closesAfterMin: data.closes_after_min,
  };
}

type RosterRow = {
  user_id: string;
  name: string;
  surname: string;
  squad_name: string;
  status: AttendanceStatus;
  source: "qr" | "manual" | null;
  checked_in_at: string | null;
  marked_by_name: string | null;
};

/** Etkinliğin katılımcı listesi (gunluk.event_roster): etkinlik gününde squad'ında aktif üyeler, durumlarıyla. */
export async function fetchRoster(eventId: number): Promise<RosterItem[]> {
  const supabase = await createClient();

  const { data, error } = await supabase.schema("gunluk").rpc("event_roster", { p_event_id: eventId });

  if (error) {
    console.error("Panel: katılımcı listesi okunamadı", { eventId, error });
    throw new Error(LOAD_ERROR);
  }

  // GEÇİCİ TİP: veritabanından üretilen tipler @gunluk/shared'e gelince (T35) bu tip onlara bağlanır.
  const rows = (data ?? []) as RosterRow[];
  return rows.map((row) => ({
    userId: row.user_id,
    name: `${row.name} ${row.surname}`.trim(),
    squadName: row.squad_name,
    status: row.status,
    source: row.source,
    checkedInAt: row.checked_in_at,
    markedByName: row.marked_by_name,
  }));
}
