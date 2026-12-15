// 35 · GNL-2.R3 · Talep detayındaki durum kutusunun metinleri (durum + talep sahibi mi → metinler).
//
// Sahibe hitap eden metinler tasarımdan. Sahibi olmayan (sorumlu ya da "program" görünürlüklü talebi gören
// katılımcı) yalnız tarafsız bir durum satırı görür; bu ayrım tasarımda yok, kullanıcı kararıdır (PR'da not).
// Hangi düğmenin görüneceği burada değil, outcomeActions'ta (request-outcome.ts); kural değişmez.

import { todayInIstanbul } from '../records/record-date';
import { UNKNOWN_CLAIMER } from './request-detail-query';

/**
 * Yanıtlandı talep bu kadar gün işlem görmezse kendiliğinden kapanır. Veritabanındaki
 * gunluk.close_stale_answered ile aynı (status_changed_at <= now() - 5 gün; saatlik çalışır).
 */
export const AUTO_CLOSE_DAYS = 5;

const DAY_MS = 24 * 60 * 60 * 1000;

// Ay adı ve bulunma eki ("13 Aralık'ta").
const MONTHS_LOCATIVE = [
  "Ocak'ta",
  "Şubat'ta",
  "Mart'ta",
  "Nisan'da",
  "Mayıs'ta",
  "Haziran'da",
  "Temmuz'da",
  "Ağustos'ta",
  "Eylül'de",
  "Ekim'de",
  "Kasım'da",
  "Aralık'ta",
];

const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

export type StatusBoxText = {
  /** Kalın ilk satır. */
  title: string;
  /** İkincil renkte ikinci satır; yoksa null. */
  detail: string | null;
};

/** "Taha", "Taha ve Ayşe", "Taha, Ayşe ve Can". Adı okunamayanlar ("—") atlanır; kimse kalmazsa null. */
export function joinNames(names: readonly string[]): string | null {
  const known = names.map((name) => name.trim()).filter((name) => name !== '' && name !== UNKNOWN_CLAIMER);
  if (known.length === 0) return null;
  if (known.length === 1) return known[0] ?? null;
  return `${known.slice(0, -1).join(', ')} ve ${known[known.length - 1]}`;
}

/** "YYYY-MM-DD" -> [yıl, ay (1-12), gün]. */
function parseDate(date: string): [number, number, number] {
  const [year, month, day] = date.split('-').map(Number);
  return [year, month, day];
}

/**
 * Kapanış tarihi cümle içinde: "13 Aralık'ta". Başka yıldaysa sayıya ek getirmemek için "13 Kasım 2025 tarihinde".
 * Gün ve yıl telefonun saat diliminden bağımsız, Europe/Istanbul'a göre. Tarih yoksa ya da okunamazsa null.
 */
export function formatClosedOn(iso: string | null, nowMs: number): string | null {
  if (iso === null) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const [year, month, day] = parseDate(todayInIstanbul(date));
  const [currentYear] = parseDate(todayInIstanbul(new Date(nowMs)));
  if (year !== currentYear) {
    return `${day} ${MONTHS[month - 1]} ${year} tarihinde`;
  }
  return `${day} ${MONTHS_LOCATIVE[month - 1]}`;
}

function closedSentence(closedAt: string | null, nowMs: number): string {
  const on = formatClosedOn(closedAt, nowMs);
  return on === null ? 'Talep kapandı.' : `Talep ${on} kapandı.`;
}

type StatusBoxInput = {
  // gunluk.request_statuses kodu
  status: string;
  isOwner: boolean;
  // Üstlenenlerin adları (RequestAssignment'ın okuduğu); yüklenmediyse boş liste.
  claimerNames: readonly string[];
  closedAt: string | null;
  // outcomeActions'tan: kapalı talep 30 gün içinde mi (ve sahip mi)?
  canReopen: boolean;
  nowMs: number;
};

/**
 * Kutudaki durum mesajı. Yanıtlandı talepte mesaj yok (çözüm, soru ve düğmeler kutunun kendisinde);
 * bilinmeyen durumda da null.
 */
export function statusBoxText({
  status,
  isOwner,
  claimerNames,
  closedAt,
  canReopen,
  nowMs,
}: StatusBoxInput): StatusBoxText | null {
  switch (status) {
    case 'open':
      return isOwner
        ? { title: 'Talebin alındı.', detail: 'Sorumlu ekip en kısa sürede ilgilenecek.' }
        : { title: 'Talep alındı.', detail: null };
    case 'claimed': {
      const names = joinNames(claimerNames);
      if (isOwner) {
        return {
          title: `${names ?? 'Sorumlu ekip'} talebinle ilgileniyor.`,
          detail: "Eklemek istediğin bir şey varsa Sohbet'e yaz.",
        };
      }
      return { title: `${names ?? 'Sorumlu ekip'} bu talepte çalışıyor.`, detail: null };
    }
    case 'closed':
      if (!isOwner) return { title: closedSentence(closedAt, nowMs), detail: null };
      return {
        title: closedSentence(closedAt, nowMs),
        detail: canReopen
          ? 'Sorun tekrar ederse yeniden açabilirsin.'
          : 'Sorun devam ediyorsa yeni talep oluşturabilirsin.',
      };
    case 'cancelled':
      return { title: 'Talep iptal edildi.', detail: null };
    default:
      return null;
  }
}

/** "YYYY-MM-DD" tarihinin UTC gece yarısı; iki tarih arasındaki fark tam gün sayısı verir. */
function dayIndexMs(date: string): number {
  const [year, month, day] = parseDate(date);
  return Date.UTC(year, month - 1, day);
}

/**
 * Yanıtlandı talebin kendiliğinden kapanmasına kalan süre (yalnız sahibe gösterilir). Son tarih
 * status_changed_at + 5 gün; aradaki fark Europe/Istanbul takvim günüyle sayılır (telefonun saat diliminden bağımsız). Son gün (ya da süre dolup saatlik iş
 * henüz çalışmadıysa) "Bugün…" ve lastDay true. Tarih okunamazsa null.
 */
export function autoCloseText(statusChangedAt: string, nowMs: number): { text: string; lastDay: boolean } | null {
  const changedMs = Date.parse(statusChangedAt);
  if (Number.isNaN(changedMs)) return null;
  const deadlineMs = changedMs + AUTO_CLOSE_DAYS * DAY_MS;
  const deadlineDay = todayInIstanbul(new Date(deadlineMs));
  const today = todayInIstanbul(new Date(nowMs));
  const days = (dayIndexMs(deadlineDay) - dayIndexMs(today)) / DAY_MS;
  if (days <= 0) return { text: 'Bugün kendiliğinden kapanacak.', lastDay: true };
  return { text: `${days} gün içinde kendiliğinden kapanacak.`, lastDay: false };
}
