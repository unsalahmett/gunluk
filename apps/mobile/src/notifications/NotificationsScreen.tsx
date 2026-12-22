import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import GlassView from '../ui/glass/GlassView';
import Icon from '../ui/Icon';
import ScreenTopBar from '../ui/ScreenTopBar';
import StackScene from '../ui/StackScene';
import { INBOX_KIND_STYLE, inboxTimeLabel, loadInbox, markAllRead, type InboxItem } from './inbox';

type LoadState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; items: InboxItem[] };

/**
 * Bildirimler (revizyon 03). Açılınca bütün bildirimler okundu sayılır ve zildeki sayı sıfırlanır; bu ziyarette
 * okunmamış olanlar yine de şeftali zemin ve noktayla ayrı görünür, böylece neyin yeni olduğu kaybolmaz.
 */
export default function NotificationsScreen() {
  const insets = useSafeAreaInsets();
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  // Ekran açıldığı andaki okunmamışlar: okundu sayıldıktan sonra da bu ziyaret boyunca vurgulu kalır.
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    loadInbox().then(
      (items) => {
        if (!alive) return;
        setFresh(new Set(items.filter((item) => item.unread).map((item) => item.id)));
        setState({ status: 'ready', items });
        if (items.some((item) => item.unread)) void markAllRead();
      },
      (error: unknown) => {
        console.error('Bildirimler okunamadı', error);
        if (alive) setState({ status: 'error' });
      },
    );
    return () => {
      alive = false;
    };
  }, [attempt]);

  const items = state.status === 'ready' ? state.items : [];

  const today = items.filter((item) => item.minutesAgo < 60 * 24);
  const earlier = items.filter((item) => item.minutesAgo >= 60 * 24);

  return (
    <StackScene>
      {/* StackScene üst güvenli alanı zaten bırakıyor; burada ikinci kez eklenmez. */}
      <ScreenTopBar title="Bildirimler" />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        {state.status === 'loading' ? <ActivityIndicator style={styles.loading} color={RENK.metin} /> : null}
        {state.status === 'error' ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Bildirimler yüklenemedi</Text>
            <Text style={styles.emptyBody}>Bağlantını kontrol edip bir daha dener misin?</Text>
            <Pressable
              onPress={() => {
                setState({ status: 'loading' });
                setAttempt((n) => n + 1);
              }}
              accessibilityRole="button"
              style={({ pressed }) => [styles.retry, pressed && styles.rowPressed]}
            >
              <Text style={styles.retryText}>Tekrar dene</Text>
            </Pressable>
          </View>
        ) : null}
        {state.status === 'ready' && items.length === 0 ? (
          <View style={styles.empty}>
            <Icon name="bell" size={28} color={RENK.ikincil} />
            <Text style={styles.emptyTitle}>Şimdilik sessiz</Text>
            <Text style={styles.emptyBody}>Bir şey olunca ilk burada göreceksin.</Text>
          </View>
        ) : null}
        {today.length > 0 ? <Section title="Bugün" items={today} fresh={fresh} /> : null}
        {earlier.length > 0 ? <Section title="Daha önce" items={earlier} fresh={fresh} /> : null}
      </ScrollView>
    </StackScene>
  );
}

function Section({ title, items, fresh }: { title: string; items: InboxItem[]; fresh: Set<string> }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle} accessibilityRole="header">
        {title}
      </Text>
      <GlassView radius={24} style={styles.card}>
        {items.map((item, index) => (
          <Row key={item.id} item={item} isNew={fresh.has(item.id)} last={index === items.length - 1} />
        ))}
      </GlassView>
    </View>
  );
}

/**
 * Talep bildirimi detayı doğrudan açar; geri düğmesi Profil'e döner, çünkü talepler Profil altında (revizyon task 20).
 * Diğer bildirimler olduğu gibi Bildirimler'in üstüne açılır.
 */
function openInboxItem(href: string) {
  if (href.startsWith('/requests/')) {
    router.navigate('/profile');
    router.push(href as never);
    return;
  }
  router.push(href as never);
}

function Row({ item, isNew, last }: { item: InboxItem; isNew: boolean; last: boolean }) {
  const kind = INBOX_KIND_STYLE[item.kind];
  const time = inboxTimeLabel(item.minutesAgo);
  return (
    <Pressable
      testID={`inbox-${item.id}`}
      onPress={() => openInboxItem(item.href)}
      accessibilityRole="button"
      accessibilityLabel={`${isNew ? 'Yeni. ' : ''}${item.title}. ${item.body}. ${item.action ? `${item.action}. ` : ''}${time}`}
      style={({ pressed }) => [styles.row, isNew && styles.rowNew, pressed && styles.rowPressed, !last && styles.rowDivider]}
    >
      <View style={[styles.iconWrap, { backgroundColor: kind.soft }]}>
        <Icon name={kind.icon} size={20} color={kind.color} />
      </View>
      <View style={styles.text}>
        <Text style={[styles.title, isNew && styles.titleNew]} numberOfLines={2}>
          {item.title}
        </Text>
        <Text style={styles.body} numberOfLines={2}>
          {item.body}
        </Text>
        {item.action ? (
          <View style={styles.action}>
            <Text style={styles.actionText}>{item.action}</Text>
            <Icon name="chevron-right" size={14} color={RENK.turuncuUstu} />
          </View>
        ) : null}
      </View>
      <View style={styles.meta}>
        <Text style={styles.time}>{time}</Text>
        {isNew ? <View style={styles.dot} /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingTop: 8, gap: 20 },
  section: { gap: 8 },
  sectionTitle: {
    fontFamily: FONT.semibold,
    fontSize: 13,
    lineHeight: 16,
    color: RENK.ikincil,
    paddingHorizontal: 4,
  },
  card: { overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  rowNew: { backgroundColor: 'rgba(255,235,214,0.55)' },
  rowPressed: { opacity: 0.7 },
  rowDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(31,19,0,0.08)' },
  iconWrap: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, minWidth: 0, gap: 2 },
  action: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 8,
    paddingHorizontal: 12,
    minHeight: 32,
    borderRadius: 16,
    backgroundColor: RENK.turuncuAcik,
  },
  actionText: { fontFamily: FONT.semibold, fontSize: 13, lineHeight: 16, color: RENK.turuncuUstu },
  title: { fontFamily: FONT.medium, fontSize: 15, lineHeight: 20, color: RENK.metin },
  titleNew: { fontFamily: FONT.semibold },
  body: { fontSize: 13, lineHeight: 18, color: RENK.ikincil },
  meta: { alignItems: 'flex-end', gap: 8, paddingTop: 2 },
  time: { fontSize: 12, lineHeight: 16, color: RENK.ikincil },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: RENK.turuncuKoyu },
  empty: { alignItems: 'center', gap: 8, paddingTop: 80, paddingHorizontal: 24 },
  emptyTitle: { fontFamily: FONT.semibold, fontSize: 17, lineHeight: 22, color: RENK.metin },
  emptyBody: { fontSize: 14, lineHeight: 20, color: RENK.ikincil, textAlign: 'center' },
  loading: { paddingTop: 80 },
  retry: {
    marginTop: 8,
    minHeight: 44,
    paddingHorizontal: 20,
    borderRadius: 22,
    justifyContent: 'center',
    backgroundColor: RENK.turuncuAcik,
  },
  retryText: { fontFamily: FONT.semibold, fontSize: 15, lineHeight: 20, color: RENK.turuncuUstu },
});
