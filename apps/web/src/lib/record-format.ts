import type { RecordKind } from "@/lib/records-filters";
import type { PanelEntryRow } from "@/lib/records-query";

// Kayıt listesinde ekrana yazılan değerler. Tür etiketleri mobildeki record-labels.ts ile aynı: ekranda üç tür,
// eski Anı ve Öğrenme kayıtları gruplarının adıyla görünür.

const KIND_LABELS: Record<RecordKind, string> = {
  work_done: "Yapılan iş veya faaliyet",
  experience: "Deneyim ve öğrenme",
  interaction: "Etkileşim ve anı",
  memory: "Etkileşim ve anı",
  learning: "Deneyim ve öğrenme",
};

const KIND_SHORT_LABELS: Record<RecordKind, string> = {
  work_done: "Yapılan iş",
  experience: "Deneyim",
  interaction: "Etkileşim",
  memory: "Etkileşim",
  learning: "Deneyim",
};

/** Dar yerler (tablo etiketi, geçmiş listesi) için kısa ad. */
export function kindShortLabel(kind: string): string {
  return KIND_SHORT_LABELS[kind as RecordKind] ?? kindLabel(kind);
}

export function kindLabel(kind: string): string {
  if (kind in KIND_LABELS) {
    return KIND_LABELS[kind as RecordKind];
  }
  // Veritabanına yeni tür eklenip burası güncellenmezse satır boş kalmasın; değer olduğu gibi görünür.
  console.error("Panel: bilinmeyen kayıt türü", kind);
  return kind;
}

const dateFormat = new Intl.DateTimeFormat("tr-TR", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Istanbul",
});

/** "2026-12-05T15:00:00+00:00" → "5 Ara 2026 18:00" (İstanbul saati). */
export function formatRecordDate(timestamp: string): string {
  return dateFormat.format(new Date(timestamp));
}

export function participantName(row: Pick<PanelEntryRow, "user_name" | "user_surname">): string {
  return `${row.user_name} ${row.user_surname}`.trim();
}

/** Görünüm metnin ilk 140 karakterini verir; kısaltıldıysa sonuna "…" eklenir (AC3). */
export function bodyPreview(row: Pick<PanelEntryRow, "body_excerpt" | "body_truncated">): string {
  return row.body_truncated ? `${row.body_excerpt.trimEnd()}…` : row.body_excerpt;
}
