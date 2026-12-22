// R · T-21 · Lider tablosu: gerçek veri (divizyon-veri gunluk.leaderboard, 20261221160000). Uydurma kişi yok.
// Kurallar veritabanında: yalnız etkin katılımcılar sıralanır; seri program günleriyle sayılır (hafta sonu ve tatil
// bozmaz); dönem "bu sprint" ya da "programın tamamı". Kayıt içeriği gelmez, yalnız ad, ekip ve sayılar.
// Sıralama burada yapılır: seçilen ölçüte göre büyükten küçüğe, eşitlikte ada göre (Türkçe).
import { initialsOf } from '../lib/person-name';
import { supabase } from '../lib/supabase';

export type LeaderboardMetric = 'entries' | 'streak';
export type LeaderboardScope = 'sprint' | 'program';

export type LeaderboardPerson = {
  id: string;
  name: string;
  initials: string;
  squadName: string;
  entries: number;
  streak: number;
  own: boolean;
};

export type RankedPerson = LeaderboardPerson & { rank: number; value: number };

type LeaderboardRow = {
  user_id: string;
  name: string;
  surname: string;
  squad_name: string | null;
  entries: number;
  streak: number;
  is_me: boolean;
};

export async function fetchLeaderboard(scope: LeaderboardScope): Promise<LeaderboardPerson[]> {
  const { data, error } = await supabase.schema('gunluk').rpc('leaderboard', { p_scope: scope });
  if (error) throw error;
  // GEÇİCİ TİP: veritabanından üretilen tipler gelene kadar satır şekli burada (gunluk.leaderboard dönüşü).
  const rows = (data ?? []) as LeaderboardRow[];
  return rows.map((row) => ({
    id: row.user_id,
    name: `${row.name} ${row.surname}`.trim(),
    initials: initialsOf(row.name, row.surname),
    squadName: row.squad_name ?? '',
    entries: row.entries,
    streak: row.streak,
    own: row.is_me,
  }));
}

/** Seçilen ölçüte göre sıralı liste. Eşitlikte ada göre. */
export function rankPeople(people: LeaderboardPerson[], metric: LeaderboardMetric): RankedPerson[] {
  const value = (person: LeaderboardPerson) => (metric === 'entries' ? person.entries : person.streak);
  return [...people]
    .sort((a, b) => value(b) - value(a) || a.name.localeCompare(b.name, 'tr'))
    .map((person, index) => ({ ...person, rank: index + 1, value: value(person) }));
}

export function metricUnit(metric: LeaderboardMetric): string {
  return metric === 'entries' ? 'kayıt' : 'gün';
}