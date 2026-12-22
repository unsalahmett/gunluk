// 09 · R · T-09 · Kazanımlar: kişinin kayıtlarındaki kazanımlar (gunluk.entries.gain, divizyon-veri #329).
// Kazanım kaydın alanıdır; ayrı bir yerde tutulmaz. Bu sorgu yalnız kişinin kendi kayıtlarını okur; kayıtlar programda
// herkese açıktır ama kazanımlar sayfası kişiseldir. Yayından kaldırılan kaydın kazanımı da sahibine görünür.
import { supabase } from '../lib/supabase';
import type { RecordKind } from '../records/record-types';

export type SavedGain = {
  /** Kazanımın yazıldığı kaydın kimliği (kazanım kaydın alanı olduğu için ikisi aynıdır). */
  id: string;
  text: string;
  kind: RecordKind | null;
  recordId: string;
  /** Kaydın oluşturulduğu an (ISO). */
  createdAt: string;
};

type GainRow = { id: string; kind: RecordKind; gain: string; created_at: string };

/** Telefona en çok bu kadar kazanım getirilir (en yenisi önde). */
const LIMIT = 500;

/** Kişinin bütün kazanımları, en yenisi önde. */
export async function fetchAllGains(): Promise<SavedGain[]> {
  const { data: session, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  const userId = session.session?.user.id;
  if (!userId) throw new Error('Kazanımlar için oturum gerekli.');
  const { data, error } = await supabase
    .schema('gunluk')
    .from('entries')
    .select('id, kind, gain, created_at')
    .eq('user_id', userId)
    .not('gain', 'is', null)
    .order('created_at', { ascending: false })
    .limit(LIMIT)
    .overrideTypes<GainRow[], { merge: false }>();
  if (error) throw error;
  return (data ?? []).map((row) => ({ id: row.id, text: row.gain, kind: row.kind, recordId: row.id, createdAt: row.created_at }));
}
