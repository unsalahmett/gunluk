// Profil ekranı verisi (tasarım: "Profil"): ad, Günlük rolü, squad ve mentor. Hepsi oturum açan herkese okunur
// (ortak.users, ortak.squads, ortak.squad_members; rolü kişinin kendi satırı).

import { fetchAvatarUrls } from '../avatar/avatar-urls';
import { fetchAttendanceSummary, type AttendanceSummary } from '../gunluk/event-attendance-query';
import { fullNameOf, shortNameOf } from '../lib/person-name';
import { istanbulDateOf } from '../lib/istanbul-time';
import { supabase } from '../lib/supabase';
import { parseDayCounter, type DayCounter, type DayCounterRow } from './day-counter-parse';

export type ProfileInfo = {
  /** Kendi kullanıcı kimliği (profil resmi yolu ve yüklemesi için). */
  userId: string;
  /** Profil resminin Storage yolu (ortak.users.avatar_url); resim yoksa null. */
  avatarPath: string | null;
  /** Profil resminin imzalı adresi; resim yoksa ya da imzalanamadıysa null (baş harfler görünür). */
  avatarUri: string | null;
  name: string;
  surname: string;
  /** "Sueda Kurnaz"; ortak.users'ta bulunamazsa null. */
  fullName: string | null;
  /** Günlük uygulamasındaki rol adı, örn. "Katılımcı". */
  roleName: string | null;
  squadName: string | null;
  /** Squad key'i ("squad-03"); kapak rengi buradan seçilir (squad-colors.ts). */
  squadKey: string | null;
  /** Program (ortak.iterations adı); bugünü kapsayan, yoksa en son başlayan. Okunamazsa null. */
  programName: string | null;
  /** "Ömer F." biçiminde squad'ın mentoru. */
  mentorName: string | null;
  /** Kendi yayındaki kayıtlarının sayısı (yayından kaldırılanlar hariç); okunamazsa null (etiket gizlenir). */
  entryCount: number | null;
  /** Y: bugüne kadar geçen program günü (ortak sayaç, GNL-9.1-T1); okunamazsa null. */
  programDayCount: number | null;
  /** X: kayıt bıraktığı program günü (ortak sayaç; program dışı günlerdeki kayıtlar sayılmaz); okunamazsa null. */
  recordedDayCount: number | null;
  /** Kendi taleplerinin sayısı; okunamazsa null. */
  requestCount: number | null;
  /** 09 · GNL-4.6-T1: "Etkinliklerin X / Y'sine katıldın", bu sprint ve programın başından beri; okunamazsa null. */
  attendance: AttendanceSummary | null;
};

/** Sayı okunamazsa profil yine açılır: o etiket gizlenir, hata kaydedilir. */
async function countOrNull(label: string, run: () => PromiseLike<number>): Promise<number | null> {
  try {
    return await run();
  } catch (error) {
    console.error(`Profil: ${label} okunamadı`, error);
    return null;
  }
}

/**
 * Kendi yayındaki kayıtları: yayından kaldırılanlar sayılmaz (GNL-9.1-T1 QA), Kazanım özeti ve İstatistiklerim ile
 * aynı sayı.
 */
async function countEntries(userId: string): Promise<number> {
  const { count, error } = await supabase
    .schema('gunluk')
    .from('entries')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .is('removed_at', null);
  if (error) throw error;
  return count ?? 0;
}

async function countRequests(userId: string): Promise<number> {
  const { count, error } = await supabase
    .schema('gunluk')
    .from('requests')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId);
  if (error) throw error;
  return count ?? 0;
}

/**
 * GNL-9.1-T1: programın başından bugüne X / Y, ortak sayaçtan (gunluk.my_day_counter). Takvim, Kazanım özeti ve
 * İstatistiklerim ile aynı değer; program günleri güncel takvimden, program dışı gündeki kayıt X'e girmez.
 */
async function fetchDayCounter(): Promise<DayCounter> {
  const { data, error } = await supabase.schema('gunluk').rpc('my_day_counter');
  if (error) throw error;
  return parseDayCounter(data as DayCounterRow[] | null);
}

/** Bugünü kapsayan iterasyonun, yoksa en son başlamış olanın adı. */
async function fetchProgramName(): Promise<string | null> {
  const today = istanbulDateOf(new Date().toISOString());
  const { data, error } = await supabase
    .schema('ortak')
    .from('iterations')
    .select('name, starts_on, ends_on')
    .lte('starts_on', today)
    .order('starts_on', { ascending: false })
    .overrideTypes<{ name: string; starts_on: string; ends_on: string }[], { merge: false }>();
  if (error) throw error;
  return (data.find((row) => row.ends_on >= today) ?? data[0])?.name ?? null;
}

type UserRow = { name: string; surname: string; avatar_url: string | null };
type RoleRow = { roles: { app_id: string; name: string } | null };
type SquadRow = { squad_id: number; member_role: 'uye' | 'mentor'; squads: { name: string; key: string } | null };
type MentorRow = { users: { name: string; surname: string } | null };

export async function fetchProfile(): Promise<ProfileInfo> {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  const me = sessionData.session?.user.id;
  if (!me) throw new Error('Profil için oturum gerekli.');

  const ortak = () => supabase.schema('ortak');

  const [entryCount, dayCounter, requestCount, attendance, programName, [userResult, rolesResult, squadResult]] = await Promise.all([
    countOrNull('kayıt sayısı', () => countEntries(me)),
    fetchDayCounter().catch((error: unknown) => {
      console.error('Profil: program günü sayacı okunamadı', error);
      return null;
    }),
    countOrNull('talep sayısı', () => countRequests(me)),
    fetchAttendanceSummary().catch((error: unknown) => {
      console.error('Profil: etkinlik katılımı okunamadı', error);
      return null;
    }),
    fetchProgramName().catch((error: unknown) => {
      console.error('Profil: program adı okunamadı', error);
      return null;
    }),
    Promise.all([
    ortak().from('users').select('name, surname, avatar_url').eq('id', me).maybeSingle<UserRow>(),
    ortak()
      .from('user_roles')
      .select('roles(app_id, name)')
      .eq('user_id', me)
      .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
      .overrideTypes<RoleRow[], { merge: false }>(),
    ortak()
      .from('squad_members')
      .select('squad_id, member_role, squads(name, key)')
      .eq('user_id', me)
      .is('left_on', null)
      .overrideTypes<SquadRow[], { merge: false }>(),
    ]),
  ]);
  if (userResult.error) throw userResult.error;
  if (rolesResult.error) throw rolesResult.error;
  if (squadResult.error) throw squadResult.error;

  const user = userResult.data;
  const roleName = rolesResult.data.find((row) => row.roles?.app_id === 'gunluk')?.roles?.name ?? null;
  // Üye olduğu squad, mentor olduğu squad'dan önce gelir.
  const squad = [...squadResult.data].sort((a, b) => (a.member_role === 'uye' ? -1 : 1) - (b.member_role === 'uye' ? -1 : 1))[0];

  let mentorName: string | null = null;
  if (squad) {
    const { data, error } = await ortak()
      .from('squad_members')
      .select('users(name, surname)')
      .eq('squad_id', squad.squad_id)
      .eq('member_role', 'mentor')
      .is('left_on', null)
      .limit(1)
      .overrideTypes<MentorRow[], { merge: false }>();
    if (error) throw error;
    const mentor = data[0]?.users;
    mentorName = mentor ? shortNameOf(mentor.name, mentor.surname) : null;
  }

  const avatarPath = user?.avatar_url ?? null;
  const avatarUri = avatarPath ? ((await fetchAvatarUrls([avatarPath])).get(avatarPath) ?? null) : null;

  return {
    userId: me,
    avatarPath,
    avatarUri,
    name: user?.name ?? '',
    surname: user?.surname ?? '',
    fullName: user ? fullNameOf(user.name, user.surname) : null,
    roleName,
    squadName: squad?.squads?.name ?? null,
    squadKey: squad?.squads?.key ?? null,
    programName,
    mentorName,
    entryCount,
    programDayCount: dayCounter?.programDays ?? null,
    recordedDayCount: dayCounter?.recordedDays ?? null,
    requestCount,
    attendance,
  };
}
