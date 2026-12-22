// R · T-21 · Profil'deki seri rozeti. Seri veritabanında hesaplanır (gunluk.my_streak, divizyon-veri 20261221160000):
// art arda kayıt bırakılan program günleri; hafta sonu ve tatil seriyi bozmaz, eklenmez (PO kararı, 21 Aralık).
// Lider tablosundaki seriyle aynı hesap. Ateşin parlak görünmesi için bugün kayıt olup olmadığına ayrıca bakılır
// (yalnız kendi kayıtları: RLS başkalarınınkini de açar, user_id filtresini biz koyarız).
import { istanbulDateOf } from '../lib/istanbul-time';
import { supabase } from '../lib/supabase';

export type Streak = { days: number; recordedToday: boolean };

export async function fetchStreak(): Promise<Streak> {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  const userId = sessionData.session?.user.id;
  if (!userId) throw new Error('Seri için oturum gerekli.');

  const today = istanbulDateOf(new Date().toISOString());

  const [streakResult, todayResult] = await Promise.all([
    supabase.schema('gunluk').rpc('my_streak'),
    supabase
      .schema('gunluk')
      .from('entries')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('entry_date', today),
  ]);
  if (streakResult.error) throw streakResult.error;
  if (todayResult.error) throw todayResult.error;

  // gunluk.my_streak tek bir tam sayı döndürür (oturum yoksa null).
  const days = (streakResult.data as number | null) ?? 0;
  return { days, recordedToday: (todayResult.count ?? 0) > 0 };
}