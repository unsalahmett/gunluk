// 03 · GNL-6.4-T2 · Panelde etkinlik katılımı: sunucu ve tarayıcı bileşenlerinin ortak tipleri ve etiketleri.
// Veri: divizyon-veri 20261211050500 (QR kaydı, check_in, mark_attendance, unmark_attendance) ve 20261221180000
// (gunluk.event_roster). Ayrıntı: divizyon-veri docs/gunluk/etkinlik-katilimi.md.

export type EventItem = {
  id: number;
  title: string;
  kind: string;
  startsAt: string;
  endsAt: string | null;
};

/** Etkinliğin QR kaydı (gunluk.event_checkin_points). */
export type CheckinPoint = {
  /** QR içeriği. Mobil bunu olduğu gibi gunluk.check_in'e gönderir. */
  token: string;
  latitude: number;
  longitude: number;
  radiusM: number;
  opensBeforeMin: number;
  closesAfterMin: number;
};

export type AttendanceStatus = "attended" | "online" | "excused" | "absent";

/** Elle işaretlenebilen durumlar (gunluk.mark_attendance). Katıldı yalnız QR ile yazılır. */
export type ManualStatus = "online" | "excused";

export type RosterItem = {
  userId: string;
  name: string;
  squadName: string;
  status: AttendanceStatus;
  source: "qr" | "manual" | null;
  checkedInAt: string | null;
  markedByName: string | null;
};

export const STATUS_ORDER: AttendanceStatus[] = ["attended", "online", "excused", "absent"];

export const STATUS_LABEL: Record<AttendanceStatus, string> = {
  attended: "Katıldı",
  online: "Online",
  excused: "Mazeretli",
  absent: "Katılmadı",
};

export const EVENT_KIND_LABEL: Record<string, string> = {
  program_gunu: "Program günü",
  ders: "Ders",
  demo: "Demo",
  toplanti: "Toplantı",
  diger: "Diğer",
};

const EVENT_TIME = new Intl.DateTimeFormat("tr-TR", {
  timeZone: "Europe/Istanbul",
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
});

/** Etkinlik zamanı İstanbul saatiyle ("21 Aralık 14:00"). */
export function formatEventTime(iso: string): string {
  return EVENT_TIME.format(new Date(iso));
}

export type ActionResult = { status: "idle" } | { status: "done" } | { status: "error"; message: string };
