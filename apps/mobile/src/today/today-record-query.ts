// Bugün · "Bugünün sayfası" (R · T-07): bugün kayıt bırakıldı mı, bugün program günü mü? Gün İstanbul saatine göre.
// Yeni tablo yok: gunluk.entries (kişinin kendi kaydı; silinen kayıt RLS'te gizli) ve ortak.events (program günleri).

import { istanbulDayRangeUtc } from '../lib/istanbul-time';
import { supabase } from '../lib/supabase';

export type TodayRecordState = {
  hasRecordToday: boolean;
  /** Program günleri okunamadıysa null: kart program günü diliyle gösterilir. */
  isProgramDay: boolean | null;
  /** Durumun okunduğu İstanbul günü. */
  today: string;
};

export async function fetchTodayRecordState(today: string): Promise<TodayRecordState> {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  const me = sessionData.session?.user.id;
  if (!me) throw new Error('Bugünün kaydı için oturum gerekli.');
  const { from, to } = istanbulDayRangeUtc(today);

  const [entries, programDay] = await Promise.all([
    // entry_date sunucuda her zaman kaydın İstanbul günüdür (tetikleyici başka tarihi reddeder).
    supabase
      .schema('gunluk')
      .from('entries')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', me)
      .eq('entry_date', today),
    supabase
      .schema('ortak')
      .from('events')
      .select('id', { count: 'exact', head: true })
      .eq('kind', 'program_gunu')
      .gte('starts_at', from)
      .lt('starts_at', to),
  ]);
  if (entries.error) throw entries.error;
  if (programDay.error) console.error('Bugün: program günü okunamadı', programDay.error);

  return {
    hasRecordToday: (entries.count ?? 0) > 0,
    isProgramDay: programDay.error ? null : (programDay.count ?? 0) > 0,
    today,
  };
}
