import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import CikisOnayi from '../giris/CikisOnayi';
import { RENK } from '../giris/tema';
import { initialsOf } from '../lib/person-name';
import { useAsyncData } from '../lib/use-async-data';
import { useReloadOnFocus } from '../lib/use-reload-on-focus';
import { useOturum } from '../oturum/OturumSaglayici';
import { FONT } from '../theme/fonts';
import Avatar from '../ui/Avatar';
import AvatarEditor from '../avatar/AvatarEditor';
import { useMembership } from '../oturum/membership';
import { useBottomBarSpace } from '../ui/glass/layout';
import Icon from '../ui/Icon';
import { CARD_SHADOW } from '../ui/card-shadow';
import TabScene from '../ui/TabScene';
import { fetchProfile } from './profile-query';
import NotificationSettingsLink from '../notifications/NotificationSettingsLink';
import StreakBadge from './StreakBadge';
import { fetchStreak } from './streak-query';
import PeriodSummaryLink from '../summary/PeriodSummaryLink';
import RequestsLink from './RequestsLink';
import Text from '../ui/AppText';

const REQUESTS_ACCENT = { color: RENK.turuncuKoyu, soft: '#FFEBD6' };

/**
 * PROFİL (docs/tasarim/design-rules.md §8): kişi bilgisi ve çıkış. Taleplerim alt barda ayrı sekmedir
 * (app/(tabs)/my-requests.tsx); Kayıtlarım Günlük'tedir. Küçük Kayıt / Program günü / Talep etiketleri 5/5 adımında gelir.
 * R · T-21: sol üstte seri rozeti (program günü serisi, gunluk.my_streak); dokununca lider tablosu açılır.
 */
export default function ProfileScreen() {
  const { kullanici, cikisYap } = useOturum();
  const bottomSpace = useBottomBarSpace();
  const [signOutOpen, setSignOutOpen] = useState(false);
  const membership = useMembership();

  const { data: info, reload: reloadProfile } = useAsyncData(fetchProfile);
  useReloadOnFocus(reloadProfile);
  const { data: streak, reload: reloadStreak } = useAsyncData(fetchStreak);
  useReloadOnFocus(reloadStreak);
  const displayName = info?.fullName ?? kullanici?.email ?? '';
  // Tasarım: "Katılımcı · Squad 01" ve altında ayrı satırda "Mentor: Ömer F.".
  const details = [
    [info?.roleName, info?.squadName].filter(Boolean).join(' · '),
    info?.mentorName ? `Mentor: ${info.mentorName}` : '',
    info?.programName ?? '',
  ].filter((line) => line !== '');
  // Hiç katılım alınan etkinliği olmayan kişide (toplam 0) etkinlik etiketleri gizlenir.
  const attendance = info?.attendance && info.attendance.totalEvents > 0 ? info.attendance : null;

  return (
    <TabScene>
      <SafeAreaView style={styles.screen} edges={['top']}>
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: bottomSpace }]}>
          {/* R · T-21: seri rozeti; dokununca lider tablosu "En uzun seri" ölçütüyle açılır. */}
          <View style={styles.topRow}>
            <Pressable
              testID="streak-badge"
              onPress={() => router.push('/leaderboard?metric=streak')}
              accessibilityRole="button"
              accessibilityHint="Lider tablosunu açar"
              style={({ pressed }) => pressed && styles.pressed}
            >
              <StreakBadge streak={streak ?? null} />
            </Pressable>
          </View>

          <View style={styles.identity}>
            {info ? (
              <AvatarEditor
                initials={initialsOf(info.name, info.surname)}
                uri={info.avatarUri}
                path={info.avatarPath}
                userId={info.userId}
                size={64}
                readOnly={membership !== 'active'}
                onChanged={reloadProfile}
              />
            ) : (
              <Avatar initials="?" size={64} own />
            )}
            <View style={styles.identityText}>
              <Text testID="profile-name" style={styles.name} numberOfLines={2}>
                {displayName}
              </Text>
              {details.map((line) => (
                <Text key={line} style={styles.detail} numberOfLines={1}>
                  {line}
                </Text>
              ))}
            </View>
            <Pressable
              testID="sign-out-button"
              onPress={() => setSignOutOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="Çıkış yap"
              style={({ pressed }) => [styles.signOut, pressed && styles.pressed]}
            >
              <Icon name="logout" color={RENK.hata} size={20} />
            </Pressable>
          </View>
          <View style={styles.tags} accessibilityLabel="Sayılar">
            <CountTag value={info?.entryCount ?? null} label="Kayıt" />
            <CountTag
              value={
                info?.recordedDayCount != null && info.programDayCount != null
                  ? `${info.recordedDayCount} / ${info.programDayCount}`
                  : null
              }
              label="Program günü"
            />
            <CountTag value={info?.requestCount ?? null} label="Talep" />
            {/* 09 · GNL-4.6-T1: etkinliklere katılım (Katıldı + Online), programın başından beri ve bu sprint.
                Toplam 0 ise (squad üyesi olmayan mentor, pasif katılımcı) iki etiket de gösterilmez (Tech Lead, #150).
                Bugün hiçbir sprintte değilse sprint etiketi gösterilmez. */}
            <CountTag
              value={attendance ? `${attendance.totalAttended} / ${attendance.totalEvents}` : null}
              label="Etkinlik"
            />
            <CountTag
              value={
                attendance?.sprintAttended != null && attendance.sprintEvents != null
                  ? `${attendance.sprintAttended} / ${attendance.sprintEvents}`
                  : null
              }
              label="Bu sprint etkinlik"
            />
          </View>
          {/* 03 · GNL-9.1-T2: Kazanım özetine giriş (tasarım GNL-9/10-T0). */}
          <PeriodSummaryLink />
          {/* 34 · GNL-2.R2: Talep ve Geri Bildirimler sayfası alt menüden çıktı, buradan açılır. */}
          <RequestsLink accent={REQUESTS_ACCENT} />
          {/* 07 · GNL-7.5-T2: Bildirim tercihleri. */}
          <NotificationSettingsLink />
        </ScrollView>

        <CikisOnayi
          gorunur={signOutOpen}
          onVazgec={() => setSignOutOpen(false)}
          onOnayla={() => {
            setSignOutOpen(false);
            void cikisYap();
          }}
        />
      </SafeAreaView>
    </TabScene>
  );
}

/** Küçük sayı etiketi ("4 Kayıt", "3 / 12 Program günü"). Sayı okunamadıysa ya da henüz gelmediyse gösterilmez. */
function CountTag({ value, label }: { value: number | string | null; label: string }) {
  if (value === null) return null;
  return (
    <View style={styles.tag} accessible accessibilityLabel={`${label} ${value}`}>
      <Text style={styles.tagCount}>{value}</Text>
      <Text style={styles.tagLabel}>{label}</Text>
    </View>
  );
}

// Ölçüler tasarımdan: avatar 64, ad 22/28 (#4A5262), çıkış beyaz 44 daire (kırmızı ikon), sayı etiketleri beyaz hap.
const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, paddingTop: 24, gap: 16 },
  topRow: { flexDirection: 'row', justifyContent: 'flex-start' },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  identityText: { flex: 1, minWidth: 0, gap: 2 },
  name: { fontFamily: FONT.bold, fontSize: 22, lineHeight: 28, color: RENK.pasifIkon },
  detail: { fontFamily: FONT.regular, fontSize: 15, lineHeight: 19, color: RENK.ikincil },
  signOut: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: RENK.yuzey,
    alignItems: 'center',
    justifyContent: 'center',
    ...CARD_SHADOW,
  },
  pressed: { opacity: 0.7 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: RENK.yuzey,
    ...CARD_SHADOW,
  },
  tagCount: { fontFamily: FONT.bold, fontSize: 16, lineHeight: 20, color: RENK.metin },
  tagLabel: { fontFamily: FONT.regular, fontSize: 16, lineHeight: 20, color: RENK.pasifIkon },
});