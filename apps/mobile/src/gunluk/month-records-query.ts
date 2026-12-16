// Günlük ekranının takvimi için: oturumdaki kullanıcının bir aydaki kendi kayıtları (yalnız kendi kayıtları).
// Neden user_id filtresi şart: RLS başkalarının kayıtlarını da açar; "yalnız benimkiler" filtresini biz koyarız
// (bkz. records/my-records-query.ts).
import { addMonths, type MonthRef } from '../calendar/calendar-grid';
import { istanbulMonthStartUtc } from '../lib/istanbul-time';
import { supabase } from '../lib/supabase';
import { RECORD_COLUMNS, toSummary, type RecordRow } from '../records/my-records-query';
import type { RecordSummary } from '../records/record-types';

/** Bir ayda en çok bu kadar kayıt okunur; günde birkaç kayıtla ay dolmaz. */
const MONTH_LIMIT = 500;

export async function fetchMonthRecords(month: MonthRef): Promise<RecordSummary[]> {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  const userId = sessionData.session?.user.id;
  if (!userId) throw new Error('Günlük için oturum gerekli.');

  const next = addMonths(month, 1);
  const { data, error } = await supabase
    .schema('gunluk')
    .from('entries')
    .select(RECORD_COLUMNS)
    .eq('user_id', userId)
    .gte('created_at', istanbulMonthStartUtc(month.year, month.month))
    .lt('created_at', istanbulMonthStartUtc(next.year, next.month))
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(MONTH_LIMIT)
    .overrideTypes<RecordRow[], { merge: false }>();
  if (error) throw error;
  return data.map(toSummary);
}

/**
 * Kişinin hiç kaydı var mı? Günlük'te program dışı günde boş durum mesajı için (03 · GNL-4.1-T2 AC6, PO 16 Aralık):
 * hiç kaydı olmayan kişiye program dışı günde de "Henüz kaydın yok." yazılır; kaydı olana o gün boş kalır.
 */
export async function hasAnyRecord(): Promise<boolean> {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  const userId = sessionData.session?.user.id;
  if (!userId) throw new Error('Günlük için oturum gerekli.');

  const { count, error } = await supabase
    .schema('gunluk')
    .from('entries')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId);
  if (error) throw error;
  return (count ?? 0) > 0;
}
