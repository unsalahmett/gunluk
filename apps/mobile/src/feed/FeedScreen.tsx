import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RENK } from '../giris/tema';
import { useAsyncData } from '../lib/use-async-data';
import { istanbulTimeOf } from '../lib/istanbul-time';
import { useReloadOnFocus } from '../lib/use-reload-on-focus';
import { useMembership } from '../oturum/membership';
import { formatLongDate } from '../records/record-date';
import { KIND_LABELS, kindLabel } from '../records/record-labels';
import { PICKABLE_KINDS, type RecordKind } from '../records/record-types';
import { useToday } from '../records/use-today';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import GlassMenu, { type GlassMenuOption } from '../ui/glass/GlassMenu';
import GlassSearchBar from '../ui/glass/GlassSearchBar';
import GlassView from '../ui/glass/GlassView';
import { useBottomBarSpace } from '../ui/glass/layout';
import Icon from '../ui/Icon';
import { KIND_STYLES } from '../records/EntryKindBadge';
import ScreenHeader from '../ui/ScreenHeader';
import SkeletonCard from '../ui/SkeletonCard';
import StatusMessage from '../ui/StatusMessage';
import TabScene from '../ui/TabScene';
import FeedCard from './FeedCard';
import {
  fetchFeed,
  fetchMyTeams,
  MIN_SEARCH_LENGTH,
  teamIdOf,
  teamScope,
  type FeedCursor,
  type FeedEntry,
  type FeedPage,
  type FeedScope,
  type FeedTeam,
} from './feed-query';

type KindFilter = RecordKind | 'all';

const NO_PAGE: FeedPage = { entries: [], nextCursor: null };

/** Yazma bittikten sonra aramanın gönderilmesi için beklenen süre (08 · GNL-4.3-T2, AC2). */
const SEARCH_DELAY_MS = 400;

/** Menüdeki "Tümü" sorguda süzgeç yok demektir. */
function kindParam(kind: KindFilter): RecordKind | null {
  return kind === 'all' ? null : kind;
}

// "Kimin kayıtları" menüsü (tasarım: "Akış"). Herkes = programdaki herkes, Ekibim = seçilen ekip, Benim = yalnız ben.
// 05 · GNL-5.2-T1: ekibi olmayanda Ekibim yok; tek ekipte "Ekibim"; birden fazla ekipte her ekip ayrı satır (ekip adıyla).
const ALL_OPTION: GlassMenuOption<FeedScope> = {
  value: 'all',
  label: 'Herkes',
  icon: <Icon name="globe" color="#5B3FB8" size={16} bold />,
  iconBackground: '#EFEAFE',
};
const MINE_OPTION: GlassMenuOption<FeedScope> = {
  value: 'mine',
  label: 'Benim',
  icon: <Icon name="profile" color="#1F7A5E" size={16} bold />,
  iconBackground: '#E3F6F0',
};

function teamLabel(team: FeedTeam, teams: readonly FeedTeam[]): string {
  return teams.length > 1 ? team.name : 'Ekibim';
}

function scopeOptions(teams: readonly FeedTeam[]): GlassMenuOption<FeedScope>[] {
  const teamOptions = teams.map((team) => ({
    value: teamScope(team.id),
    label: teamLabel(team, teams),
    icon: <Icon name="group" color={RENK.gunlukVurgu} size={16} bold />,
    iconBackground: RENK.yumusak,
  }));
  return [ALL_OPTION, ...teamOptions, MINE_OPTION];
}

function scopeLabel(scope: FeedScope, teams: readonly FeedTeam[]): string {
  if (scope === 'all') return 'Herkes';
  if (scope === 'mine') return 'Benim';
  const team = teams.find((candidate) => candidate.id === teamIdOf(scope));
  return team ? teamLabel(team, teams) : 'Ekibim';
}

const KIND_OPTIONS: readonly GlassMenuOption<KindFilter>[] = [
  { value: 'all', label: 'Tümü', icon: <Icon name="filter" color={RENK.pasifIkon} size={16} bold />, iconBackground: RENK.bgMuted },
  ...PICKABLE_KINDS.map((kind) => ({
    value: kind,
    label: KIND_LABELS[kind],
    icon: <Icon name={KIND_STYLES[kind].icon} color={KIND_STYLES[kind].color} size={16} bold />,
    iconBackground: KIND_STYLES[kind].background,
  })),
];

const EMPTY_MESSAGES: Record<'all' | 'team' | 'mine', { title: string; body: string }> = {
  all: { title: 'Henüz kayıt yok', body: "İlk kaydı Günlük'ten sen ekleyebilirsin." },
  team: { title: 'Ekibinde henüz kayıt yok', body: 'Ekip arkadaşların kayıt oluşturunca burada görünür.' },
  mine: { title: 'Henüz kaydın yok', body: "Günlük'ten ilk kaydını ekleyebilirsin." },
};

/**
 * TOPLULUK: programdaki kayıtlar yeniden eskiye listelenir. Süzgeç ve arama yokken Anlık Akış paylaşımları da aynı
 * sırada görünür (R · T-12); silinen paylaşım sekmeye dönünce yenilemeyle kalkar. "Kimin kayıtları", tür süzgeci ve arama sorguyu sunucuda
 * daraltır; üçü birlikte çalışır (34 · GNL-1.11-T1, 35 · GNL-1.11-T2, 08 · GNL-4.3-T2).
 * Tasarımdaki "Gün N", görsel küçük resimleri ve yorum sayısı için bu ekranda veri yok; eklenmedi.
 */
export default function FeedScreen() {
  const today = useToday();
  const bottomSpace = useBottomBarSpace();
  // 11 · GNL-5.1-T5: pasif katılımcı akışı görmez. Üyelik okunurken ya da pasifken sorgu atılmaz (başkasının kaydı
  // ne çekilir ne bir an görünür); asıl koruma veritabanındaki okuma kuralıdır.
  const membership = useMembership();
  const [chosenScope, setScope] = useState<FeedScope>('all');
  const [kind, setKind] = useState<KindFilter>('all');
  const [query, setQuery] = useState('');
  // 08 · GNL-4.3-T2: arama sunucuda yapılır. Yazma bitince (SEARCH_DELAY_MS) ve en az 2 karakterle istek gider;
  // her harfte ayrı istek gitmez. Tek harfte ya da alan temizlenince tüm liste hemen geri gelir (AC2, AC6).
  const [search, setSearch] = useState('');
  useEffect(() => {
    const term = query.trim();
    const next = term.length >= MIN_SEARCH_LENGTH ? term : '';
    const timer = setTimeout(() => setSearch(next), next === '' ? 0 : SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [query]);

  // Kişinin ekipleri: "Ekibim" seçenekleri bunlardan çıkar (GNL-5.2 AC2, AC3). Okunamazsa Ekibim gösterilmez;
  // Herkes ve Benim çalışmaya devam eder.
  const teamsData = useAsyncData(fetchMyTeams);
  useReloadOnFocus(teamsData.reload);
  const teams = useMemo(() => teamsData.data ?? [], [teamsData.data]);
  const scopeMenuOptions = useMemo(() => scopeOptions(teams), [teams]);

  // Seçili ekip artık kişinin ekipleri arasında değilse (ekipten ayrıldıysa) Herkes'e dönülür.
  const chosenTeamId = teamIdOf(chosenScope);
  const scope: FeedScope =
    chosenTeamId !== null && teamsData.data && !teams.some((team) => team.id === chosenTeamId) ? 'all' : chosenScope;

  // Sonuç hangi kapsamın olduğunu da taşır; kapsam değişince eski listesi yenisi gelene dek gösterilmez.
  const load = useCallback(
    async () => ({
      scope,
      search,
      kind,
      page: membership === 'active' ? await fetchFeed(scope, null, search, kindParam(kind)) : NO_PAGE,
      at: new Date().toISOString(),
    }),
    [scope, search, kind, membership],
  );
  const { data, failed, loading, refreshing, reload, refresh } = useAsyncData(load);
  useReloadOnFocus(reload);

  // İlk sayfadan sonra gelen 20'şerli sayfalar. İlk sayfa (data) her yenilenişte yeni nesne olur; `base` eşleşmeyince
  // eski ek sayfalar atılır, yani yenileme ve kapsam değişimi listeyi baştan kurar.
  const [more, setMore] = useState<{
    base: unknown;
    entries: FeedEntry[];
    cursor: FeedCursor | null;
    loading: boolean;
    failed: boolean;
  } | null>(null);
  const extra = more && more.base === data ? more : null;
  const nextCursor = extra ? extra.cursor : (data?.page.nextCursor ?? null);
  const loadingMore = extra?.loading ?? false;

  const loadMore = useCallback(() => {
    if (!data || data.scope !== scope || data.search !== search || data.kind !== kind || !nextCursor || loadingMore) return;
    const base = data;
    const known = extra?.entries ?? [];
    setMore({ base, entries: known, cursor: nextCursor, loading: true, failed: false });
    fetchFeed(scope, nextCursor, search, kindParam(kind)).then(
      (page) =>
        setMore((current) => {
          if (current?.base !== base) return current;
          // Aynı kayıt iki kez görünmesin (sayfalar arasında yeni kayıt gelmiş olabilir).
          const seen = new Set(current.entries.map((entry) => entry.id));
          const fresh = page.entries.filter((entry) => !seen.has(entry.id));
          return { base, entries: [...current.entries, ...fresh], cursor: page.nextCursor, loading: false, failed: false };
        }),
      (error: unknown) => {
        console.error('Akışın devamı yüklenemedi', error);
        setMore((current) => (current?.base === base ? { ...current, loading: false, failed: true } : current));
      },
    );
  }, [data, scope, search, kind, nextCursor, loadingMore, extra]);

  const visible = useMemo(() => {
    if (!data || data.scope !== scope || data.search !== search || data.kind !== kind) return null;
    return [...data.page.entries, ...(extra?.entries ?? [])];
  }, [data, scope, search, kind, extra]);

  const emptyKey = teamIdOf(scope) !== null ? 'team' : scope === 'mine' ? 'mine' : 'all';

  const refreshControl = (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={refresh}
      tintColor={RENK.metin}
      colors={[RENK.metin]}
    />
  );

  const activeFilters = (
    <View style={styles.tags}>
      {scope !== 'all' ? (
        <FilterTag label={scopeLabel(scope, teams)} removeLabel="Kimin kayıtları süzgecini kaldır" onRemove={() => setScope('all')} />
      ) : null}
      {kind !== 'all' ? (
        <FilterTag label={kindLabel(kind)} removeLabel="Tür süzgecini kaldır" onRemove={() => setKind('all')} />
      ) : null}
    </View>
  );

  if (membership === 'passive') {
    return (
      <TabScene>
        <SafeAreaView style={styles.screen} edges={['top']}>
          <View style={styles.header}>
            <ScreenHeader title="Divizyon Günlüğü" subtitle={formatLongDate(today)} subtitleTestID="feed-date" />
          </View>
          <View style={styles.centered}>
            <StatusMessage
              testID="feed-passive"
              title="Aktif bir programda olmadığın için akışı göremezsin"
              body="Kendi eski kayıtlarına Günlük'ten ulaşabilirsin."
              actionLabel="Günlük'e geç"
              onAction={() => router.replace('/')}
            />
          </View>
        </SafeAreaView>
      </TabScene>
    );
  }

  return (
    <TabScene>
      <SafeAreaView style={styles.screen} edges={['top']}>
        <View style={styles.header}>
          <ScreenHeader title="Topluluk" subtitle={formatLongDate(today)} subtitleTestID="feed-date" />
          <View style={styles.toolbar}>
            <GlassSearchBar testID="feed-search" value={query} onChangeText={setQuery} placeholder="Toplulukta ara" />
            <GlassMenu
              variant="round"
              testID="feed-kind-menu"
              menuTestID="feed-kind-option"
              accessibilityLabel="Kayıt türüne göre süz"
              options={KIND_OPTIONS}
              value={kind}
              onChange={setKind}
              active={kind !== 'all'}
              icon={<Icon name="filter" color={RENK.metin} size={20} />}
            />
            <GlassMenu
              variant="round"
              testID="feed-scope-menu"
              menuTestID="feed-scope-option"
              accessibilityLabel="Kimin kayıtları"
              options={scopeMenuOptions}
              value={scope}
              onChange={setScope}
              active={scope !== 'all'}
              icon={<Icon name="group" color={RENK.metin} size={22} />}
            />
          </View>
          {scope !== 'all' || kind !== 'all' ? activeFilters : null}
        </View>

        {visible === null && !loading && failed ? (
          <View style={styles.centered}>
            <StatusMessage
              testID="feed-error"
              title="Kayıtlar yüklenemedi"
              body="Bağlantını kontrol edip tekrar dene."
              actionLabel="Tekrar dene"
              onAction={reload}
              icon="wifi-off"
            />
          </View>
        ) : visible === null || membership === 'loading' ? (
          <View testID="feed-loading" style={styles.list}>
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </View>
        ) : (
          <FlatList
            testID="feed-list"
            data={visible}
            keyExtractor={(entry) => entry.id}
            renderItem={({ item }) => <FeedCard entry={item} today={today} />}
            ItemSeparatorComponent={Separator}
            ListHeaderComponent={
              failed ? (
                <GlassView variant="flat" radius={18} style={styles.stale}>
                  <View accessibilityRole="alert" style={styles.staleRow}>
                    <Icon name="wifi-off" color={RENK.pasifIkon} size={20} />
                    <Text style={styles.staleText}>
                      Bağlantı yok.
                      {data ? ` Akış en son ${istanbulTimeOf(data.at)}'de güncellendi,` : ''} Aşağı çekip tekrar dene.
                    </Text>
                  </View>
                </GlassView>
              ) : undefined
            }
            ListEmptyComponent={
              search !== '' ? (
                // AC5 (GNL-4.3)
                <StatusMessage testID="feed-empty" title="Sonuç bulunamadı" body="Başka bir kelimeyle ya da süzgeçle tekrar dene." />
              ) : kind !== 'all' ? (
                // AC3 (GNL-1.11)
                <StatusMessage testID="feed-empty" title="Bu türde kayıt yok" body="Başka bir tür seçip tekrar dene." />
              ) : (
                <StatusMessage testID="feed-empty" title={EMPTY_MESSAGES[emptyKey].title} body={EMPTY_MESSAGES[emptyKey].body} />
              )
            }
            onEndReached={loadMore}
            onEndReachedThreshold={0.5}
            ListFooterComponent={
              loadingMore ? (
                <View testID="feed-loading-more" style={styles.footer}>
                  <ActivityIndicator color={RENK.metin} />
                </View>
              ) : extra?.failed ? (
                <Pressable testID="feed-more-retry" onPress={loadMore} accessibilityRole="button" style={styles.footer}>
                  <Text style={styles.staleText}>Devamı yüklenemedi. Tekrar dene.</Text>
                </Pressable>
              ) : undefined
            }
            contentContainerStyle={[styles.listContent, { paddingBottom: bottomSpace }]}
            keyboardShouldPersistTaps="handled"
            refreshControl={refreshControl}
          />
        )}
      </SafeAreaView>
    </TabScene>
  );
}

function FilterTag({ label, removeLabel, onRemove }: { label: string; removeLabel: string; onRemove: () => void }) {
  return (
    <Pressable
      onPress={onRemove}
      accessibilityRole="button"
      accessibilityLabel={`${label}. ${removeLabel}`}
      style={({ pressed }) => [styles.tagHit, pressed && styles.pressed]}
    >
      <GlassView variant="clear" radius={999} style={styles.tag}>
        <Text style={styles.tagText}>{label}</Text>
        <Icon name="close" color={RENK.ikincil} size={14} />
      </GlassView>
    </Pressable>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

// Ölçüler tasarımdan: liste ekranı kenarı 16, bölümler arası 16, kartlar arası 12.
const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { paddingHorizontal: 16, paddingTop: 24, paddingBottom: 16, gap: 16 },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tagHit: { minHeight: 44, justifyContent: 'center' },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 8 },
  tagText: { fontFamily: FONT.bold, fontSize: 13, lineHeight: 18, color: RENK.metin },
  pressed: { opacity: 0.7 },
  list: { paddingHorizontal: 16, gap: 12 },
  listContent: { paddingHorizontal: 16, flexGrow: 1 },
  separator: { height: 12 },
  footer: { minHeight: 56, alignItems: 'center', justifyContent: 'center', paddingVertical: 12 },
  centered: { flex: 1, justifyContent: 'center' },
  stale: { marginBottom: 12 },
  staleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  staleText: { flex: 1, fontFamily: FONT.semibold, fontSize: 15, lineHeight: 19, color: RENK.metin },
});
