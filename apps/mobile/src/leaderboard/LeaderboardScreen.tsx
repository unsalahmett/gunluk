import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { squadIdentity } from '../feed/squad-identity';
import { RENK } from '../giris/tema';
import { Flame } from '../profile/StreakBadge';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import Avatar from '../ui/Avatar';
import GlassView from '../ui/glass/GlassView';
import Icon from '../ui/Icon';
import StackScene from '../ui/StackScene';
import {
  fetchLeaderboard,
  metricUnit,
  rankPeople,
  type LeaderboardMetric,
  type LeaderboardPerson,
  type LeaderboardScope,
  type RankedPerson,
} from './leaderboard-query';

const FALLBACK = { color: RENK.turuncuKoyu, soft: RENK.yumusak };
// Kürsü sırası soldan sağa: 2, 1, 3. Blok yükseklikleri sıraya göre.
const PODIUM_ORDER = [1, 0, 2];
const BLOCK_HEIGHT = [118, 88, 66];

const SCOPE_LABEL: Record<LeaderboardScope, string> = { sprint: 'Bu sprint', program: 'Programın tamamı' };

/** Bir dönemin yükleme sonucu. Seçili dönemle eşleşmiyorsa (dönem yeni değişti) ekran "yükleniyor" sayar. */
type LoadResult = { scope: LeaderboardScope; people: LeaderboardPerson[] | null; failed: boolean };

/**
 * LİDER TABLOSU (R · T-21). Profil'den ve seri rozetinden açılır.
 * Üstte iki ölçüt: "En çok kayıt" ve "En uzun seri"; altında dönem: "Bu sprint" (varsayılan) ve "Programın tamamı".
 * Kürsüde ilk üç (1. turuncu camda), altında diğerleri; oturumdaki kişi "Sen" diye ve açık turuncu zeminle ayrılır.
 * Veriler gunluk.leaderboard'dan: yalnız etkin katılımcılar, seri program günleriyle (PO kararı, 21 Aralık).
 */
export default function LeaderboardScreen() {
  const params = useLocalSearchParams<{ metric?: string }>();
  const [metric, setMetric] = useState<LeaderboardMetric>(params.metric === 'streak' ? 'streak' : 'entries');
  const [scope, setScope] = useState<LeaderboardScope>('sprint');
  const [result, setResult] = useState<LoadResult | null>(null);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    let alive = true;
    fetchLeaderboard(scope)
      .then((rows) => {
        if (alive) setResult({ scope, people: rows, failed: false });
      })
      .catch(() => {
        if (alive) setResult({ scope, people: null, failed: true });
      });
    return () => {
      alive = false;
    };
  }, [scope]);

  const current = result?.scope === scope ? result : null;
  const people = current?.people ?? null;
  const failed = current?.failed ?? false;

  const ranked: RankedPerson[] = people ? rankPeople(people, metric) : [];
  const podium = ranked.slice(0, 3);
  const rest = ranked.slice(3);
  const me = ranked.find((person) => person.own);

  return (
    <StackScene>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: 8, paddingBottom: insets.bottom + 24 }]}>
        <View style={styles.topBar}>
          <Pressable
            testID="leaderboard-back"
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Geri"
            style={({ pressed }) => pressed && styles.pressed}
          >
            <GlassView variant="clear" radius={22} style={styles.round}>
              <Icon name="chevron-left" color={RENK.metin} size={20} />
            </GlassView>
          </Pressable>
          <View style={styles.titleBox}>
            <Text style={styles.title} accessibilityRole="header">
              Lider tablosu
            </Text>
            <Text style={styles.subtitle}>{SCOPE_LABEL[scope]}</Text>
          </View>
          <View style={styles.round} />
        </View>

        {/* Ölçüt seçimi. */}
        <View style={styles.segment} accessibilityRole="tablist">
          <SegmentButton label="En çok kayıt" active={metric === 'entries'} onPress={() => setMetric('entries')} />
          <SegmentButton label="En uzun seri" active={metric === 'streak'} onPress={() => setMetric('streak')} />
        </View>

        {/* Dönem seçimi. */}
        <View style={styles.segment} accessibilityRole="tablist">
          <SegmentButton label={SCOPE_LABEL.sprint} active={scope === 'sprint'} onPress={() => setScope('sprint')} />
          <SegmentButton label={SCOPE_LABEL.program} active={scope === 'program'} onPress={() => setScope('program')} />
        </View>

        {failed ? (
          <Text style={styles.note}>Sıralama yüklenemedi. Bağlantını kontrol edip tekrar dene.</Text>
        ) : people === null ? (
          <Text style={styles.note}>Yükleniyor…</Text>
        ) : ranked.length === 0 ? (
          <Text style={styles.note}>
            {scope === 'sprint' ? 'Bu sprintte henüz sıralama yok.' : 'Henüz sıralama yok.'}
          </Text>
        ) : (
          <>
            {me ? (
              <Text style={styles.myRank}>{`Sen ${me.rank}. sıradasın · ${me.value} ${metricUnit(metric)}`}</Text>
            ) : null}

            {/* Kürsü: 2 · 1 · 3. */}
            <View style={styles.podium}>
              {PODIUM_ORDER.map((index) => {
                const person = podium[index];
                if (!person) return <View key={index} style={styles.podiumColumn} />;
                return <PodiumColumn key={person.id} person={person} place={index} metric={metric} />;
              })}
            </View>

            {/* Diğerleri. */}
            {rest.length > 0 ? (
              <GlassView variant="flat" radius={28} style={styles.list}>
                {rest.map((person, index) => (
                  <Row key={person.id} person={person} metric={metric} last={index === rest.length - 1} />
                ))}
              </GlassView>
            ) : null}

            <Text style={styles.note}>Yalnız etkin katılımcılar sıralanır. Seri program günleriyle sayılır.</Text>
          </>
        )}
      </ScrollView>
    </StackScene>
  );
}

function SegmentButton({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      style={[styles.segmentItem, active && styles.segmentActive]}
    >
      <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{label}</Text>
    </Pressable>
  );
}

function ValuePill({ value, metric }: { value: number; metric: LeaderboardMetric }) {
  return (
    <View style={styles.valuePill}>
      {metric === 'streak' ? <Flame lit size={14} /> : null}
      <Text style={styles.valueText}>{`${value} ${metricUnit(metric)}`}</Text>
    </View>
  );
}

function PodiumColumn({ person, place, metric }: { person: RankedPerson; place: number; metric: LeaderboardMetric }) {
  const squad = squadIdentity(person.squadName) ?? FALLBACK;
  const first = place === 0;
  const avatarSize = first ? 72 : 58;
  return (
    <View
      style={styles.podiumColumn}
      accessible
      accessibilityLabel={`${person.rank}. ${person.own ? 'Sen' : person.name}, ${person.value} ${metricUnit(metric)}`}
    >
      {first ? <Icon name="star" color={RENK.turuncuKoyu} size={22} bold /> : null}
      <View style={[styles.podiumAvatar, { borderColor: squad.color, borderRadius: (avatarSize + 8) / 2 }]}>
        <Avatar initials={person.initials} size={avatarSize} own={person.own} />
      </View>
      <Text style={[styles.podiumName, person.own && styles.ownText]} numberOfLines={1}>
        {person.own ? 'Sen' : person.name}
      </Text>
      <ValuePill value={person.value} metric={metric} />
      <GlassView variant={first ? 'orange' : 'clear'} radius={18} style={[styles.block, { height: BLOCK_HEIGHT[place] }]}>
        <Text style={[styles.blockNumber, first && styles.blockNumberFirst]}>{person.rank}</Text>
      </GlassView>
    </View>
  );
}

function Row({ person, metric, last }: { person: RankedPerson; metric: LeaderboardMetric; last: boolean }) {
  const squad = squadIdentity(person.squadName) ?? FALLBACK;
  return (
    <View
      style={[styles.row, !last && styles.rowDivider, person.own && styles.rowOwn]}
      accessible
      accessibilityLabel={`${person.rank}. ${person.own ? 'Sen' : person.name}, ${person.squadName}, ${person.value} ${metricUnit(metric)}`}
    >
      <Text style={styles.rank}>{person.rank}</Text>
      <Avatar initials={person.initials} size={40} own={person.own} />
      <View style={styles.rowText}>
        <Text style={[styles.rowName, person.own && styles.ownText]} numberOfLines={1}>
          {person.own ? 'Sen' : person.name}
        </Text>
        <Text style={[styles.rowSquad, { color: squad.color }]} numberOfLines={1}>
          {person.squadName}
        </Text>
      </View>
      <View style={styles.rowValue}>
        {metric === 'streak' ? <Flame lit size={15} /> : null}
        <Text style={styles.rowValueText}>{person.value}</Text>
        <Text style={styles.rowUnit}>{metricUnit(metric)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, gap: 16 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  round: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
  titleBox: { alignItems: 'center' },
  title: { fontFamily: FONT.bold, fontSize: 18, lineHeight: 23, color: RENK.metin },
  subtitle: { fontFamily: FONT.medium, fontSize: 12, lineHeight: 16, color: RENK.ikincil },
  segment: { flexDirection: 'row', padding: 4, borderRadius: 22, backgroundColor: 'rgba(237,239,244,0.9)' },
  segmentItem: { flex: 1, height: 38, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  segmentActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#1E2228',
    shadowOpacity: 0.1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  segmentText: { fontFamily: FONT.medium, fontSize: 14, color: RENK.ikincil },
  segmentTextActive: { fontFamily: FONT.semibold, color: RENK.metin },
  myRank: { fontFamily: FONT.medium, fontSize: 13, color: RENK.ikincil, textAlign: 'center', marginTop: -4 },
  podium: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: 4 },
  podiumColumn: { flex: 1, alignItems: 'center', gap: 6 },
  podiumAvatar: { padding: 2, borderWidth: 2, backgroundColor: '#FFFFFF' },
  podiumName: { fontFamily: FONT.semibold, fontSize: 14, color: RENK.metin, maxWidth: '100%' },
  ownText: { color: RENK.turuncuKoyu },
  valuePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    height: 26,
    paddingHorizontal: 10,
    borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1,
    borderColor: 'rgba(33,33,33,0.06)',
    marginBottom: 4,
  },
  valueText: { fontFamily: FONT.semibold, fontSize: 12, color: RENK.metin },
  block: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  blockNumber: { fontFamily: FONT.bold, fontSize: 34, color: 'rgba(33,33,33,0.25)' },
  blockNumberFirst: { fontSize: 44, color: 'rgba(255,255,255,0.9)' },
  list: { paddingVertical: 6, paddingHorizontal: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 10, borderRadius: 20 },
  rowDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(33,33,33,0.08)' },
  rowOwn: { backgroundColor: RENK.yumusak, borderBottomColor: 'transparent' },
  rank: { width: 22, fontFamily: FONT.bold, fontSize: 15, color: RENK.ikincil, textAlign: 'center' },
  rowText: { flex: 1, minWidth: 0 },
  rowName: { fontFamily: FONT.semibold, fontSize: 15, lineHeight: 20, color: RENK.metin },
  rowSquad: { fontFamily: FONT.medium, fontSize: 12, lineHeight: 16 },
  rowValue: { flexDirection: 'row', alignItems: 'baseline', gap: 3 },
  rowValueText: { fontFamily: FONT.bold, fontSize: 17, color: RENK.metin },
  rowUnit: { fontFamily: FONT.medium, fontSize: 12, color: RENK.ikincil },
  note: { fontFamily: FONT.regular, fontSize: 12, color: RENK.ikincil, textAlign: 'center' },
});