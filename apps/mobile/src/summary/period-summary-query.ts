// 03 · GNL-9.1-T2 · Kazanım özeti verisi.
// Sayılar divizyon-veri #277'deki fonksiyonlardan (docs/gunluk/donem-ozeti-istatistik.md):
//   gunluk.my_day_counter(p_from, p_to): X / Y (ortak sayaç; Profil ve takvimle aynı değer)
//   gunluk.my_period_summary(p_from, p_to): türe göre kayıt sayısı
// Kayıt listesi bu ekranın sorgusudur: kendi kayıtları, dönemde, yayından kaldırılanlar hariç (removed_at is null).
// Gün kaydın entry_date'i; aralık iki uç dahil, bugünden sonrası sayılmaz (fonksiyonlarla aynı kural).

import { istanbulDateOf } from '../lib/istanbul-time';
import { supabase } from '../lib/supabase';
import { RECORD_COLUMNS, toSummary, type RecordRow } from '../records/my-records-query';
import { countByGroup, kindGroupOf, PICKABLE_KINDS, type RecordKind, type RecordSummary } from '../records/record-types';
import type { Period, Sprint } from './period-options';

/** Bir dönemde en çok bu kadar kayıt listelenir; sayılar sınırsızdır (fonksiyonlardan gelir). */
const LIST_LIMIT = 500;

export type KindGroup = { kind: RecordKind; count: number; records: RecordSummary[] };

export type PeriodSummary = {
  entryCount: number;
  /** X / Y; okunamazsa null (kart sayaç satırı olmadan açılır, hata kaydedilir). */
  entryDays: number | null;
  programDays: number | null;
  /** Kaydı olan tür grupları, tanım sırasıyla (PICKABLE_KINDS). */
  groups: KindGroup[];
};

type SprintRow = { id: number; iteration_id: number; name: string; starts_on: string; ends_on: string };
type CounterRow = { entry_days: number; program_days: number };
type SummaryRow = { kind: string; entry_count: number };

export function todayIstanbul(): string {
  return istanbulDateOf(new Date().toISOString());
}

/** Başlamış sprintler (ortak.sprints, oturum açan herkes okur). */
export async function fetchStartedSprints(today: string): Promise<Sprint[]> {
  const { data, error } = await supabase
    .schema('ortak')
    .from('sprints')
    .select('id, iteration_id, name, starts_on, ends_on')
    .lte('starts_on', today)
    .order('starts_on', { ascending: false })
    .overrideTypes<SprintRow[], { merge: false }>();
  if (error) throw error;
  return data.map((row) => ({ id: row.id, iterationId: row.iteration_id, name: row.name, startsOn: row.starts_on, endsOn: row.ends_on }));
}

/** Fonksiyonların p_from / p_to parametreleri; sınırsız uç gönderilmez. */
export function rangeParams(period: Period): { p_from?: string; p_to?: string } {
  return { ...(period.from ? { p_from: period.from } : {}), ...(period.to ? { p_to: period.to } : {}) };
}

async function fetchCounter(period: Period): Promise<CounterRow | null> {
  const { data, error } = await supabase.schema('gunluk').rpc('my_day_counter', rangeParams(period));
  if (error) throw error;
  // Üretilen veritabanı tipleri henüz yok (record-types.ts); satır biçimi #277'deki fonksiyonun dönüşü.
  return ((data ?? []) as CounterRow[])[0] ?? null;
}

async function fetchKindCounts(period: Period): Promise<Map<string, number>> {
  const { data, error } = await supabase.schema('gunluk').rpc('my_period_summary', rangeParams(period));
  if (error) throw error;
  return new Map(((data ?? []) as SummaryRow[]).map((row) => [row.kind, row.entry_count]));
}

async function fetchPeriodRecords(period: Period, today: string): Promise<RecordSummary[]> {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  const userId = sessionData.session?.user.id;
  if (!userId) throw new Error('Kazanım özeti için oturum gerekli.');

  const to = period.to && period.to < today ? period.to : today;
  let query = supabase
    .schema('gunluk')
    .from('entries')
    .select(RECORD_COLUMNS)
    .eq('user_id', userId)
    .is('removed_at', null)
    .lte('entry_date', to);
  if (period.from) query = query.gte('entry_date', period.from);
  const { data, error } = await query
    .order('entry_date', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(LIST_LIMIT)
    .overrideTypes<RecordRow[], { merge: false }>();
  if (error) throw error;
  return data.map(toSummary);
}

export async function fetchPeriodSummary(period: Period, today: string): Promise<PeriodSummary> {
  const [counter, kindCounts, records] = await Promise.all([
    fetchCounter(period).catch((error: unknown) => {
      console.error('Kazanım özeti: gün sayacı okunamadı', error);
      return null;
    }),
    fetchKindCounts(period),
    fetchPeriodRecords(period, today),
  ]);

  const groups: KindGroup[] = [];
  // Üç grup: eski Anı Etkileşim'e, eski Öğrenme Deneyim'e sayılır ve listelenir.
  const grouped = countByGroup(kindCounts);
  for (const kind of PICKABLE_KINDS) {
    const count = grouped.groups.get(kind) ?? 0;
    if (count === 0) continue;
    groups.push({ kind, count, records: records.filter((record) => kindGroupOf(record.kind) === kind) });
  }
  for (const kind of grouped.unknown) console.error('Kazanım özeti: bilinmeyen kayıt türü', kind);

  return {
    entryCount: [...kindCounts.values()].reduce((sum, count) => sum + count, 0),
    entryDays: counter?.entry_days ?? null,
    programDays: counter?.program_days ?? null,
    groups,
  };
}
