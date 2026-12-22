// 34 · GNL-2.R2 · Talep ve Geri Bildirimler sayfasının kuralları (Eda'nın demosu, 21 Aralık; PO revizesi 20 Aralık).
// Kişi yalnız kendi taleplerini görür; iptal edilenler listede yok. Açık sayfası: Açık, Üstlenildi, Yanıtlandı.
// Kapanan sayfası: Kapandı. Kart yerinde açılır; sola kaydırınca duruma göre tek işlem çıkar.
// Asıl kurallar veritabanında (gunluk.transition_request → _apply_transition): burası yalnız ekranı yönlendirir.
// Saf fonksiyonlar: cihaz ve veritabanı gerekmez; birim testi own-requests-model.test.ts.
//
// Eda'nın kararıyla (21 Aralık) demodaki "Yanıt yaz / Not ekle" (mobilde talep sohbeti yok) ve "Okundu / Okunmadı"
// yok. Geri bildirimde ekibin kararı (Uygulanacak / Şimdilik değil) panelden verilir, adı veritabanından gelir.

/** Kapanan talebin yeniden açılabildiği süre (gün); request-outcome.ts ve veritabanıyla aynı. */
export const REOPEN_WINDOW_DAYS = 30;
/** Yanıtlandı talep bu kadar gün yanıtsız kalırsa kendiliğinden kapanır (gunluk.close_stale_answered). */
export const AUTO_CLOSE_DAYS = 5;

const DAY_MS = 24 * 60 * 60 * 1000;

export type OwnRequest = {
  id: string;
  trackingNo: string;
  title: string;
  description: string;
  /** gunluk.request_statuses kodu: open, claimed, answered, closed (cancelled listeye gelmez). */
  status: string;
  typeName: string;
  /** request_types.code: support, feedback; eski talepler eski kodlarla gelir. */
  typeCode: string;
  createdAt: string;
  /** Yalnız Kapandı talepte dolu. */
  closedAt: string | null;
  /** Son durum değişikliği; Yanıtlandı talebin 5 günlük kendiliğinden kapanma sayacı buna bakar. */
  statusChangedAt: string;
  /** Talebi üstlenenlerin adları, üstlenme sırasıyla. */
  claimedBy: string[];
  /** Ekibin geri bildirim kararı; yalnız geri bildirimde dolu, okunamazsa boş. */
  feedbackStatus: FeedbackStatus | null;
};

/** gunluk.feedback_statuses satırı: evaluating, will_implement, not_now. Yeni geri bildirim evaluating ile açılır. */
export type FeedbackStatus = { code: string; name: string };

/** Ekip kararını verdiyse o karar; hâlâ değerlendiriliyorsa ya da talep geri bildirim değilse null. */
export function feedbackDecision(request: Pick<OwnRequest, 'typeCode' | 'feedbackStatus'>): FeedbackStatus | null {
  if (request.typeCode !== 'feedback' || request.feedbackStatus === null) return null;
  return request.feedbackStatus.code === 'evaluating' ? null : request.feedbackStatus;
}

export type RequestTab = 'open' | 'closed';

/** Kartın sola kaydırınca çıkan ya da açıkken altında duran işlemi. */
export type RequestAction = 'withdraw' | 'resolve' | 'reopen';

/** Kapandı talep Kapanan sayfasında, diğerleri Açık sayfasında. İptal edilenler hiç gösterilmez. */
export function tabOf(request: Pick<OwnRequest, 'status'>): RequestTab | null {
  if (request.status === 'cancelled') return null;
  return request.status === 'closed' ? 'closed' : 'open';
}

/** İki sayfanın listeleri; sıra korunur (sorgu en yeniyi önce getirir). */
export function splitByTab<T extends Pick<OwnRequest, 'status'>>(requests: readonly T[]): { open: T[]; closed: T[] } {
  const open: T[] = [];
  const closed: T[] = [];
  for (const request of requests) {
    const tab = tabOf(request);
    if (tab === 'open') open.push(request);
    else if (tab === 'closed') closed.push(request);
  }
  return { open, closed };
}

/** Kapanıştan sonra 30 gün içinde mi? Tam 30. günde hâlâ açılabilir (veritabanıyla aynı sınır). */
export function canReopen(request: Pick<OwnRequest, 'status' | 'closedAt'>, now: number): boolean {
  if (request.status === 'answered') return true;
  if (request.status !== 'closed' || request.closedAt === null) return false;
  const closed = Date.parse(request.closedAt);
  if (Number.isNaN(closed)) return false;
  return now - closed <= REOPEN_WINDOW_DAYS * DAY_MS;
}

/**
 * Sola kaydırınca çıkan işlem (demodaki sıra):
 * - Açık (kimse üstlenmedi): Geri çek. Veritabanı ilk yanıttan sonra reddeder.
 * - Yanıtlandı: Çözüldü.
 * - Kapandı (30 gün içinde): Yeniden aç (gerekçe kartın içinde istenir).
 * - Üstlenildi: işlem yok ("Yanıt yaz" mobilde yok).
 */
export function swipeAction(request: Pick<OwnRequest, 'status' | 'closedAt'>, now: number): RequestAction | null {
  if (request.status === 'open') return 'withdraw';
  if (request.status === 'answered') return 'resolve';
  if (request.status === 'closed' && canReopen(request, now)) return 'reopen';
  return null;
}

export const ACTION_LABELS: Record<RequestAction, string> = {
  withdraw: 'Geri çek',
  resolve: 'Çözüldü',
  reopen: 'Yeniden aç',
};

/** Açık sayfadaki kartın ilerleme çubuğu (yüzde). Kapanan kartta çubuk yok. */
export function progressOf(status: string): number | null {
  if (status === 'open') return 25;
  if (status === 'claimed') return 55;
  if (status === 'answered') return 80;
  return null;
}

const MONTHS_SHORT = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];

/** "Bugün 09:15", "Dün", "15 Ara"; gün sınırı Europe/Istanbul. Okunamazsa boş. */
export function shortDate(iso: string, now: number): string {
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return '';
  const offset = 3 * 60 * 60 * 1000; // Türkiye yıl boyu UTC+3
  const day = (t: number) => Math.floor((t + offset) / DAY_MS);
  const diff = day(now) - day(time);
  const local = new Date(time + offset);
  if (diff <= 0) {
    const hh = String(local.getUTCHours()).padStart(2, '0');
    const mm = String(local.getUTCMinutes()).padStart(2, '0');
    return `Bugün ${hh}:${mm}`;
  }
  if (diff === 1) return 'Dün';
  return `${local.getUTCDate()} ${MONTHS_SHORT[local.getUTCMonth()]}`;
}

/** "Taha", "Taha ve Ayşe", "Taha, Ayşe ve Can"; okunamayan ad ("—") atlanır. */
function joinNames(names: readonly string[]): string | null {
  const known = names.map((n) => n.trim()).filter((n) => n !== '' && n !== '—');
  if (known.length === 0) return null;
  if (known.length === 1) return known[0] ?? null;
  return `${known.slice(0, -1).join(', ')} ve ${known[known.length - 1]}`;
}

/**
 * Kart başlığının altındaki gri satır (35 · GNL-2.R3 durum metinleri):
 * - Destek: Alındı → "X ilgileniyor" → "Yanıtın var" → Çözüldü (Kapanan'da rozet).
 * - Geri bildirim: Alındı → Değerlendiriliyor → Uygulanacak / Şimdilik değil. Karar talebin durumundan ayrıdır:
 *   ekip talep kapanmadan da verebilir, o yüzden verildiği an yazılır. Kapanan'da karar rozette durur.
 */
export function metaLine(request: OwnRequest, now: number): string {
  const feedback = request.typeCode === 'feedback';
  const decision = feedbackDecision(request);
  if (decision && request.status !== 'closed') return decision.name;
  switch (request.status) {
    case 'open':
      return `Alındı · ${shortDate(request.createdAt, now)}`;
    case 'claimed':
      return feedback ? 'Değerlendiriliyor' : `${joinNames(request.claimedBy) ?? 'Ekip'} ilgileniyor`;
    case 'answered':
      return feedback ? 'Değerlendiriliyor' : 'Yanıtın var · çözüldü mü?';
    case 'closed':
      return request.closedAt ? `Kapandı · ${shortDate(request.closedAt, now)}` : 'Kapandı';
    default:
      return '';
  }
}

/** Kapanan sayfadaki kartın rozeti: destekte "Çözüldü"; geri bildirimde ekibin kararı, karar verilmediyse "Kapandı". */
export function closedBadge(request: Pick<OwnRequest, 'typeCode' | 'feedbackStatus'>): string {
  if (request.typeCode !== 'feedback') return 'Çözüldü';
  return feedbackDecision(request)?.name ?? 'Kapandı';
}

/**
 * Kart açıkken açıklamanın altındaki kısa durum metni (demodaki metinler, sohbet ve okundu olmadan). Yanıtlandı talepte
 * metin yok: kart yerine kendiliğinden kapanma sayacını gösterir (autoCloseText, 35 · GNL-2.R3). Kapandı talepte
 * `closedOn` kapanış tarihinin cümle içindeki biçimidir ("13 Aralık'ta"; formatClosedOn).
 */
export function hintText(request: OwnRequest, now: number, closedOn: string | null = null): string {
  const feedback = request.typeCode === 'feedback';
  // Karar verildiyse "henüz kimse bakmadı" ya da "değerlendiriyor" yazmak yanlış olur.
  const decision = feedbackDecision(request);
  if (decision && request.status !== 'closed') return `Ekip geri bildirimini değerlendirdi: ${decision.name}.`;
  switch (request.status) {
    case 'open':
      return `${feedback ? 'Geri bildirimin ulaştı, teşekkürler!' : 'Talebin ulaştı. Biri ilgilenince haber vereceğiz.'} Henüz kimse bakmadığı için geri çekebilirsin.`;
    case 'claimed':
      return `${joinNames(request.claimedBy) ?? 'Ekip'} ${feedback ? 'geri bildirimini değerlendiriyor.' : 'talebinle ilgileniyor.'}`;
    case 'closed': {
      const closed = closedOn ? `Talep ${closedOn} kapandı. ` : '';
      return canReopen(request, now)
        ? `${closed}Sorun tekrar ederse yeniden açabilirsin.`
        : `${closed}Sorun devam ediyorsa yeni talep oluşturabilirsin.`;
    }
    default:
      return '';
  }
}

/** Gerekçe boş ya da yalnız boşluksa gönderilmez (veritabanı da reddeder). */
export function isValidReason(reason: string): boolean {
  return reason.trim().length > 0;
}
