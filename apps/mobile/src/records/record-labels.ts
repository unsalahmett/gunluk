import type { RecordKind } from './record-types';

// Etiket metinleri GNL-1.3'teki beş tür adıyla aynı: kayıt formundaki tür seçimi de bu adları kullanıyor
// (EntryKindSelector.tsx, GNL-1.3-T2). Etiketin görsel bileşenini 24 · GNL-1.3-T3 yapacak; bu harita o task'a kadar
// kartın düz metin göstermesi içindir. Görünürlük etiketi yok: PO revizyonu (6 Aralık, GNL-1.8 AC3) kartta
// kapsam etiketi istemiyor.
// Revizyon task 11 (yerel prototip): beş değer üç ada iner; eski Anı ve Öğrenme kayıtları gruplarının adıyla görünür.
export const KIND_LABELS: Record<RecordKind, string> = {
  work_done: 'Yapılan iş veya faaliyet',
  experience: 'Deneyim ve öğrenme',
  interaction: 'Etkileşim ve anı',
  memory: 'Etkileşim ve anı',
  learning: 'Deneyim ve öğrenme',
};

/** Etiket ve çipler için kısa ad (dar yerlerde). */
export const KIND_SHORT_LABELS: Record<RecordKind, string> = {
  work_done: 'Yapılan iş',
  experience: 'Deneyim',
  interaction: 'Etkileşim',
  memory: 'Etkileşim',
  learning: 'Deneyim',
};

/** Türün ekrandaki adı. Haritada olmayan (yeni eklenmiş) bir türde değerin kendisi döner, ekran boş kalmaz. */
export function kindLabel(kind: string): string {
  return KIND_LABELS[kind as RecordKind] ?? kind;
}



const MONTHS = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];

/** "2026-12-05" → "5 Ara". Kayıt kartının alt satırı için (tasarım: "10 Ara · Gün 14"). */
export function formatShortDate(recordDate: string): string {
  const [, month, day] = recordDate.split('-').map(Number);
  return `${day} ${MONTHS[month - 1]}`;
}

/** "2026-12-05" → "5 Ara 2026". Cihazın Intl desteğine bağlı kalmamak için elle biçimlenir. */
export function formatRecordDate(recordDate: string): string {
  const [year, month, day] = recordDate.split('-').map(Number);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

/** Türkiye 2016'dan beri yaz saati uygulamıyor: İstanbul her zaman UTC+3. */
const ISTANBUL_OFFSET_MS = 3 * 60 * 60 * 1000;

/** "2026-12-06T11:05:00+00:00" → "6 Ara 2026, 14:05" (İstanbul saati). Düzenlenme zamanı için (GNL-1.12 AC4). */
export function formatEditedAt(timestamp: string): string {
  const local = new Date(Date.parse(timestamp) + ISTANBUL_OFFSET_MS);
  const hh = String(local.getUTCHours()).padStart(2, '0');
  const mm = String(local.getUTCMinutes()).padStart(2, '0');
  return `${formatRecordDate(local.toISOString().slice(0, 10))}, ${hh}:${mm}`;
}

/** "2026-12-06T11:05:00+00:00" → "6 Ara 2026, 14:05" (İstanbul saati). Oluşturulma tarihi-saati için (GNL-1.2 AC5). */
export function formatCreatedAt(timestamp: string): string {
  return formatEditedAt(timestamp);
}

/** 12 → "12. gün". Program dışı günde (null) bunun yerine OFF_PROGRAM_LABEL gösterilir. */
export function formatProgramDay(programDay: number | null): string | null {
  return programDay === null ? null : `${programDay}. gün`;
}

/** Program günü olmayan tarihteki kayıtta kartta ve detayda görünen etiket (GNL-1.2 AC4). */
export const OFF_PROGRAM_LABEL = 'Program dışı gün';

/** "2026-12-06T11:05:00+00:00" → "14:05" (İstanbul saati). Kayıt kartındaki saat için. */
export function formatTimeOfDay(timestamp: string): string {
  const local = new Date(Date.parse(timestamp) + ISTANBUL_OFFSET_MS);
  const hh = String(local.getUTCHours()).padStart(2, '0');
  const mm = String(local.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}
