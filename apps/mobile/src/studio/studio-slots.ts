// Stüdyo planının saf hesapları (R · T-18): dilim ızgarası ve İstanbul saati. Veritabanına dokunmaz; birim testi
// studio-slots.test.ts. Veri okuma ve yazma studio-plan.ts'te.

export type Room = { id: string; name: string; opensAt: string; closesAt: string; slotMinutes: number };

export type BookingStatus = 'pending' | 'approved';

/** Plandaki bir dolu dilim. Başkasınınsa kimlik ve amaç gelmez. */
export type PlanEntry = {
  /** Yalnız kendi isteğinde dolu. */
  bookingId: string | null;
  start: string;
  end: string;
  status: BookingStatus | 'taken';
  mine: boolean;
  purpose: string | null;
};

/** Kendi isteğin (bekleyen ya da onaylı): iptal penceresi bunu kullanır. */
export type MyBooking = { id: string; day: string; start: string; end: string; purpose: string; status: BookingStatus };

export type SlotState = 'free' | 'taken' | 'mine' | 'pending' | 'past';

export type Slot = { start: string; end: string; state: SlotState; booking: MyBooking | null };

function toMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

function toTime(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

/** İstanbul günü ve saati ("2026-12-22", "10:00") -> UTC ISO. */
export function istanbulSlotToUtc(day: string, time: string): string {
  const ms = Date.parse(`${day}T${time}:00+03:00`);
  if (Number.isNaN(ms)) throw new Error('Dilim zamanı okunamadı.');
  return new Date(ms).toISOString();
}

/**
 * Günün dilimleri. `nowTime` yalnız bugün için verilir: başlamış dilimler "past" olur (veritabanı başlamış dilime
 * istek de iptal de kabul etmez). Kendi isteğin: onaylıysa "mine", bekliyorsa "pending"; başkasınınki "taken".
 */
export function buildDaySlots(room: Room, day: string, entries: PlanEntry[], nowTime: string | null): Slot[] {
  const slots: Slot[] = [];
  const open = toMinutes(room.opensAt);
  const close = toMinutes(room.closesAt);
  for (let start = open; start + room.slotMinutes <= close; start += room.slotMinutes) {
    const startText = toTime(start);
    const endText = toTime(start + room.slotMinutes);
    const entry = entries.find(
      (item) => toMinutes(item.start) < start + room.slotMinutes && toMinutes(item.end) > start,
    );
    let state: SlotState;
    let booking: MyBooking | null = null;
    if (nowTime !== null && start <= toMinutes(nowTime)) state = 'past';
    else if (!entry) state = 'free';
    else if (entry.mine && entry.bookingId && (entry.status === 'approved' || entry.status === 'pending')) {
      state = entry.status === 'approved' ? 'mine' : 'pending';
      booking = { id: entry.bookingId, day, start: entry.start, end: entry.end, purpose: entry.purpose ?? '', status: entry.status };
    } else state = 'taken';
    slots.push({ start: startText, end: endText, state, booking });
  }
  return slots;
}
