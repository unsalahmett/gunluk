// Stüdyo · Sprint Odası planı ve rezervasyon isteği (R · T-18, revizyon R-23/R-24). Veri divizyon-veri'de
// (docs/gunluk/studyo-rezervasyon.md): gunluk.studio_rooms (oda saatleri ve dilim süresi) ve üç fonksiyon:
// studio_plan (günün dolu dilimleri; başkasının isteğinde kim ve amaç gelmez), request_studio_booking (bekleyen istek;
// geçmiş, 14 günden ileri, ızgara dışı ve dolu dilimi veritabanı reddeder), cancel_studio_booking (kendi isteğini iptal).
// Saatler İstanbul saatiyle (sabit UTC+3) gösterilir.

import { istanbulDateOf, istanbulTimeOf } from '../lib/istanbul-time';
import { supabase } from '../lib/supabase';
import { istanbulSlotToUtc, type PlanEntry, type Room } from './studio-slots';

export { buildDaySlots, istanbulSlotToUtc } from './studio-slots';
export type { BookingStatus, MyBooking, PlanEntry, Room, Slot, SlotState } from './studio-slots';

/** Amaç alanının sınırı (veritabanı da 120'yi aşanı reddeder). */
export const PURPOSE_MAX_LENGTH = 120;

/** Kullanıcıya gösterilecek sade bir cümle taşıyan hata. `staleSlot`: dilim artık seçilemez, aynı istek yinelenmez. */
export class StudioError extends Error {
  constructor(
    message: string,
    readonly staleSlot: boolean,
  ) {
    super(message);
  }
}

/** Plan eskidiği için reddedilen istekler: plan yenilenir, kişi başka saat seçer. */
const STALE_SLOT_HINTS = new Set(['slot_taken', 'slot_in_past', 'slot_too_far', 'slot_invalid', 'room_not_found']);

type DbError = { code?: string; hint?: string; message?: string } | null;

const listeners = new Set<() => void>();

/** Kendi rezervasyonların değişince (istek gönderildi, iptal edildi) plan ekran kapanmadan yenilenir. */
export function onBookingsChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notifyBookingsChange() {
  for (const listener of listeners) listener();
}

/** Etkin stüdyo odası (bugün tek oda: Sprint Odası). Oda yoksa null. */
export async function loadStudioRoom(): Promise<Room | null> {
  const { data, error } = await supabase
    .schema('gunluk')
    .from('studio_rooms')
    .select('id, name, opens_at, closes_at, slot_minutes')
    .eq('is_active', true)
    .order('name')
    .limit(1)
    .overrideTypes<{ id: string; name: string; opens_at: string; closes_at: string; slot_minutes: number }[], { merge: false }>();
  if (error) throw error;
  const row = data[0];
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    opensAt: row.opens_at.slice(0, 5),
    closesAt: row.closes_at.slice(0, 5),
    slotMinutes: row.slot_minutes,
  };
}

type PlanRow = {
  booking_id: string | null;
  starts_at: string;
  ends_at: string;
  status: string;
  is_mine: boolean;
  purpose: string | null;
};

/** Planı okuyamayan rol (ör. direktörlük): ekranda sade bir açıklama gösterilir. */
export function isNoPermission(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: string }).code === '42501';
}

/** Bir günün dolu dilimleri (bekleyen ve onaylı istekler), İstanbul saatiyle. */
export async function loadDayPlan(room: Room, day: string): Promise<PlanEntry[]> {
  const { data, error } = await supabase.schema('gunluk').rpc('studio_plan', { p_room_id: room.id, p_from: day, p_to: day });
  if (error) throw error;
  return ((data as PlanRow[] | null) ?? [])
    .filter((row) => istanbulDateOf(row.starts_at) === day)
    .map((row) => ({
      bookingId: row.booking_id,
      start: istanbulTimeOf(row.starts_at),
      end: istanbulTimeOf(row.ends_at),
      status: row.status === 'approved' || row.status === 'pending' ? row.status : 'taken',
      mine: row.is_mine,
      purpose: row.purpose,
    }));
}

function requestErrorMessage(error: DbError): string {
  switch (error?.hint) {
    case 'slot_taken':
      return 'Bu saat az önce doldu. Plana dönüp başka bir saat seç.';
    case 'slot_in_past':
      return 'Bu saat geçti. Plana dönüp başka bir saat seç.';
    case 'slot_too_far':
    case 'slot_invalid':
    case 'room_not_found':
      return 'Bu saat artık seçilemiyor. Plana dönüp yeniden seç.';
    case 'inactive_member':
      return 'Pasif üyeler rezervasyon isteği açamaz.';
    case 'purpose_invalid':
      return 'Ne için olduğunu 1-120 karakterle yaz.';
    default:
      if (error?.code === '42501') return 'Rezervasyon isteği açma yetkin yok.';
      return 'İstek gönderilemedi. Yazdığın duruyor; tekrar dene.';
  }
}

/**
 * Rezervasyon isteği: onay bekler (onay ve ret panelde, R-25). Aynı dilimde bekleyen ya da onaylı istek varsa
 * veritabanı reddeder; ekranda sade bir cümle çıkar.
 */
export async function requestBooking(input: { room: Room; day: string; start: string; purpose: string }): Promise<void> {
  const { error } = await supabase.schema('gunluk').rpc('request_studio_booking', {
    p_room_id: input.room.id,
    p_starts_at: istanbulSlotToUtc(input.day, input.start),
    p_purpose: input.purpose,
  });
  if (error) {
    console.error('Rezervasyon isteği gönderilemedi', error);
    const staleSlot = STALE_SLOT_HINTS.has(error.hint ?? '');
    // Plan bu dilimi hâlâ boş gösteriyor olabilir: ekran kapanmadan yenilensin.
    if (staleSlot) notifyBookingsChange();
    throw new StudioError(requestErrorMessage(error), staleSlot);
  }
  notifyBookingsChange();
}

/** Kişi kendi isteğini (bekleyen ya da onaylı, başlamamış) iptal eder; dilim yeniden boşalır. */
export async function cancelBooking(id: string): Promise<void> {
  const { error } = await supabase.schema('gunluk').rpc('cancel_studio_booking', { p_booking_id: id });
  if (error) throw error;
  notifyBookingsChange();
}
