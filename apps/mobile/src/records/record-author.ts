// 21 · GNL-1.10-T3 · Kayıt detayının yazar satırı: ad, profil resmi, squad.
// Kayıt satırında yalnız user_id vardır; ad ve resim ortak.users'tan, squad ortak.squad_members'tan okunur
// (akıştaki kart gibi). Okunamayan parça detayı bozmaz: yazar satırı gösterilmez, hata kaydedilir.

import { fetchAvatarUrls } from '../avatar/avatar-urls';
import { supabase } from '../lib/supabase';
import { fullNameOf } from '../lib/person-name';
import { pickSquadName, type MembershipRow } from './record-author-rules';

export type RecordAuthor = {
  /** "Ad Soyad"; ikisi de boşsa null (ekran "Katılımcı" yazar). */
  name: string | null;
  initials: { name: string; surname: string };
  /** Profil resminin imzalı adresi; yoksa null (baş harfler görünür). */
  avatarUri: string | null;
  /** Sürmekte olan squad'ı; yoksa null. Üye olduğu squad mentor olduğundan önce gelir. */
  squadName: string | null;
};

type UserRow = { name: string; surname: string; avatar_url: string | null };
export async function fetchRecordAuthor(userId: string): Promise<RecordAuthor | null> {
  try {
    const [userResult, membershipResult] = await Promise.all([
      supabase
        .schema('ortak')
        .from('users')
        .select('name, surname, avatar_url')
        .eq('id', userId)
        .maybeSingle()
        .overrideTypes<UserRow | null, { merge: false }>(),
      supabase
        .schema('ortak')
        .from('squad_members')
        .select('member_role, squads(name)')
        .eq('user_id', userId)
        .is('left_on', null)
        .overrideTypes<MembershipRow[], { merge: false }>(),
    ]);
    if (userResult.error) throw userResult.error;
    const user = userResult.data;
    if (!user) return null;
    // Squad okunamazsa yazar satırı squad'sız açılır.
    if (membershipResult.error) console.error('Kayıt yazarının squad bilgisi okunamadı', membershipResult.error);
    const avatarUrls = await fetchAvatarUrls([user.avatar_url]);
    return {
      name: fullNameOf(user.name, user.surname),
      initials: { name: user.name, surname: user.surname },
      avatarUri: user.avatar_url ? (avatarUrls.get(user.avatar_url) ?? null) : null,
      squadName: membershipResult.error ? null : pickSquadName(membershipResult.data ?? []),
    };
  } catch (error) {
    console.error('Kayıt yazarı yüklenemedi', error);
    return null;
  }
}
