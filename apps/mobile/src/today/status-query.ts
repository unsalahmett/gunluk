// Bugün · durum kartı (R · T-04, revizyon R-09): sprint ilerlemesi.
// Yalnız program günleri sayılır: hafta sonu ve tatil sprint günlerine girmez.
// Yeni tablo yok: ortak.events (program günleri), ortak.sprints.
// Seri kartı yok (20 Aralık kararı; seri Profil'de, R · T-21). Görev kartı R · T-04b ile gelir.

import { istanbulDateOf } from '../lib/istanbul-time';
import { supabase } from '../lib/supabase';

export type TodayStatus = {
  /** Bugünü kapsayan sprint: adı, bugüne kadar geçen program günü (bugün dahil) ve toplam program günü. */
  sprint: { name: string; day: number; total: number } | null;
};

/** Sprintin program günlerinden "gün / toplam": bugün dahil geçenler ve hepsi. Program günü yoksa null. */
export function sprintProgress(
  programDays: readonly string[],
  sprint: { starts_on: string; ends_on: string },
  today: string,
): { day: number; total: number } | null {
  const inSprint = programDays.filter((day) => day >= sprint.starts_on && day <= sprint.ends_on);
  if (inSprint.length === 0) return null;
  return { day: inSprint.filter((day) => day <= today).length, total: inSprint.length };
}

export async function fetchTodayStatus(): Promise<TodayStatus> {
  const today = istanbulDateOf(new Date().toISOString());

  const { data: sprints, error: sprintError } = await supabase
    .schema('ortak')
    .from('sprints')
    .select('name, starts_on, ends_on')
    .lte('starts_on', today)
    .gte('ends_on', today)
    .order('starts_on', { ascending: false })
    .limit(1)
    .overrideTypes<{ name: string; starts_on: string; ends_on: string }[], { merge: false }>();
  if (sprintError) throw sprintError;
  const current = sprints[0];
  if (!current) return { sprint: null };

  // Sprint aralığındaki program günleri (İstanbul günleri; aralığın iki ucu UTC'de bir gün genişletilir).
  const from = new Date(`${current.starts_on}T00:00:00Z`);
  from.setUTCDate(from.getUTCDate() - 1);
  const to = new Date(`${current.ends_on}T00:00:00Z`);
  to.setUTCDate(to.getUTCDate() + 2);
  const { data: events, error: eventsError } = await supabase
    .schema('ortak')
    .from('events')
    .select('starts_at')
    .eq('kind', 'program_gunu')
    .gte('starts_at', from.toISOString())
    .lt('starts_at', to.toISOString())
    .overrideTypes<{ starts_at: string }[], { merge: false }>();
  if (eventsError) throw eventsError;

  const programDays = [...new Set(events.map((row) => istanbulDateOf(row.starts_at)))];
  const progress = sprintProgress(programDays, current, today);
  return { sprint: progress ? { name: current.name, ...progress } : null };
}
