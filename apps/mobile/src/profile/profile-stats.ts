// 10 · GNL-4.7-T1 (revize 20 Aralık): Profil'in saf hesapları. Supabase'e ve React Native'e bağlı değil; birim testi
// node --test ile çalışır (profile-stats.test.ts).

/** Program günü halkasının dolu oranı (0–1): kayıt bırakılan gün / geçen program günü. Program günü 0 ise boş. */
export function dayRingFraction(recordedDays: number, programDays: number): number {
  if (programDays <= 0 || recordedDays <= 0) return 0;
  return Math.min(1, recordedDays / programDays);
}

/** Yüzde (0–100, yuvarlanmış); etkinlik yoksa null: grafikte o ay boş görünür, "%0" denmez. */
export function attendancePercent(attended: number, events: number): number | null {
  if (events <= 0) return null;
  return Math.round((Math.min(attended, events) / events) * 100);
}

export type MonthRef = { year: number; month: number };

/** Bugünü kapsayan ay dahil, eskiden yeniye `count` ay. `today` "YYYY-MM-DD". */
export function lastMonths(today: string, count: number): MonthRef[] {
  const [year, month] = today.split('-').map(Number);
  const months: MonthRef[] = [];
  for (let back = count - 1; back >= 0; back -= 1) {
    const index = year * 12 + (month - 1) - back;
    months.push({ year: Math.floor(index / 12), month: (index % 12) + 1 });
  }
  return months;
}

const MONTH_SHORT = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'] as const;

export function monthShortName(month: number): string {
  return MONTH_SHORT[month - 1] ?? '';
}

/** Yalnız katıldı ve online "katıldı" sayılır; mazeretli ve katılmadı payda'da kalır (PO, 13 Aralık, #251). */
export function countAttended(statuses: readonly string[]): number {
  return statuses.filter((status) => status === 'attended' || status === 'online').length;
}
