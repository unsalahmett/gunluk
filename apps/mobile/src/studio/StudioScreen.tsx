import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { dateKey } from '../calendar/calendar-grid';
import { RENK } from '../giris/tema';
import { istanbulTimeOf } from '../lib/istanbul-time';
import { useAsyncData } from '../lib/use-async-data';
import { useReloadOnFocus } from '../lib/use-reload-on-focus';
import { MONTHS, todayInIstanbul } from '../records/record-date';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import { BOTTOM_BAR_SPACE } from '../ui/glass/layout';
import Icon, { type IconName } from '../ui/Icon';
import ScreenHeader from '../ui/ScreenHeader';
import StatusMessage from '../ui/StatusMessage';
import TabScene from '../ui/TabScene';
import GlassSheet from '../ui/glass/GlassSheet';
import { showToast } from '../ui/toast';
import {
  buildDaySlots,
  cancelBooking,
  isNoPermission,
  loadDayPlan,
  loadStudioRoom,
  onBookingsChange,
  type MyBooking,
  type PlanEntry,
  type Room,
  type Slot,
  type SlotState,
} from './studio-plan';
import { useStudioBookingChanges } from './studio-realtime';

/** Gün seçicide bugünden başlayarak gösterilen gün sayısı (veritabanı da 14 günden ilerisini reddeder). */
const DAYS_AHEAD = 14;
const SHORT_WEEKDAYS = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];

function addDays(day: string, delta: number): string {
  const [year, month, date] = day.split('-').map(Number);
  const next = new Date(Date.UTC(year, month - 1, date + delta));
  return dateKey({ year: next.getUTCFullYear(), month: next.getUTCMonth() + 1 }, next.getUTCDate());
}

function weekdayOf(day: string): number {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, date)).getUTCDay();
}

/** `nowDay` ve `nowTime` yüklemedeki İstanbul günü ve saati: ekran gece yarısını geçse de geçmiş dilim doğru hesaplanır. */
type DayPlan = { day: string; room: Room | null; entries: PlanEntry[]; nowDay: string; nowTime: string; noPermission: boolean };

/** Her durum renk + ikon + yazıyla ayrılır; renk tek başına anlam taşımaz. */
const SLOT_LOOK: Record<SlotState, { label: string; icon: IconName | null; card: object; text: string; iconColor: string }> = {
  free: { label: 'Boş', icon: 'plus', card: { backgroundColor: '#FFFFFF', borderColor: 'rgba(255,179,71,0.6)', borderStyle: 'dashed' }, text: RENK.metin, iconColor: RENK.turuncuKoyu },
  taken: { label: 'Dolu', icon: 'close', card: { backgroundColor: 'rgba(118,118,128,0.14)', borderColor: 'transparent' }, text: RENK.ikincil, iconColor: RENK.ikincil },
  mine: { label: 'Senin', icon: 'check', card: { backgroundColor: RENK.turuncuAcik, borderColor: RENK.turuncuAcik }, text: RENK.turuncuUstu, iconColor: RENK.turuncuUstu },
  pending: { label: 'Onay bekliyor', icon: 'clock', card: { backgroundColor: RENK.yumusak, borderColor: 'rgba(255,179,71,0.5)' }, text: RENK.turuncuUstu, iconColor: RENK.turuncuKoyu },
  past: { label: 'Geçti', icon: null, card: { backgroundColor: 'rgba(118,118,128,0.06)', borderColor: 'transparent' }, text: 'rgba(96,105,123,0.55)', iconColor: RENK.ikincil },
};

/**
 * Stüdyo sekmesi (revizyon 01, 23): Sprint Odası'nın günlük planı. Üstte gün seçici (varsayılan bugün), altında saat
 * dilimleri: Boş, Dolu (kimin aldığı yazmaz), Senin (onaylı rezervasyonun), Onay bekliyor (gönderdiğin istek).
 * Boş dilime dokununca rezervasyon formu açılır, kendi isteğine dokununca iptal penceresi (task 24). Kendi
 * rezervasyonun değişince plan ekran kapanmadan yenilenir.
 * Oda ve dolu dilimler veritabanından gelir (studio-plan.ts); kendi isteğin panelde onaylanınca anlık güncellenir.
 */
export default function StudioScreen() {
  const [today, setToday] = useState(() => todayInIstanbul());
  const [day, setDay] = useState(today);
  const days = useMemo(() => Array.from({ length: DAYS_AHEAD }, (_, index) => addDays(today, index)), [today]);

  // Her yüklemede şu anki saat de alınır: ekran açık kaldıkça başlayan dilimler "geçti" olur.
  const load = useCallback(async (): Promise<DayPlan> => {
    const now = new Date();
    const nowDay = todayInIstanbul(now);
    const nowTime = istanbulTimeOf(now.toISOString());
    const room = await loadStudioRoom();
    if (!room) return { day, room, entries: [], nowDay, nowTime, noPermission: false };
    try {
      return { day, room, entries: await loadDayPlan(room, day), nowDay, nowTime, noPermission: false };
    } catch (error) {
      // Planı okuma izni olmayan rol (ör. direktörlük): hata değil, açıklama gösterilir.
      if (isNoPermission(error)) return { day, room, entries: [], nowDay, nowTime, noPermission: true };
      throw error;
    }
  }, [day]);
  const plan = useAsyncData(load);
  const reload = plan.reload;
  useReloadOnFocus(reload);
  useEffect(() => onBookingsChange(reload), [reload]);
  useStudioBookingChanges(reload);
  // Uygulama arka plandan dönünce: o arada başlayan ya da dolan dilimler boş görünmesin.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') reload();
    });
    return () => subscription.remove();
  }, [reload]);

  // Ekran gece yarısını geçtiyse gün şeridi yeni günden başlar; geçmişte kalan seçim bugüne taşınır.
  // (Çizim sırasında ayarlanır: React'in "props/veri değişince state'i ayarla" kalıbı; effect'te ek çizim olmaz.)
  const loadedDay = plan.data?.nowDay;
  if (loadedDay && loadedDay > today) {
    setToday(loadedDay);
    if (day < loadedDay) setDay(loadedDay);
  }

  // Gün değişince eski günün verisi yeni günün dilimleri gibi gösterilmez.
  const current = plan.data && plan.data.day === day ? plan.data : null;
  const room = current?.room ?? null;
  const slots = useMemo(
    () => {
      if (!current?.room) return [];
      // Geçmiş gün (ekran gece yarısını geçtiyse): bütün dilimler geçti; bugün: başlamış dilimler geçti.
      const nowTime = day < current.nowDay ? '24:00' : day === current.nowDay ? current.nowTime : null;
      return buildDaySlots(current.room, day, current.entries, nowTime);
    },
    [current, day],
  );
  const freeCount = slots.filter((slot) => slot.state === 'free').length;
  // Bugünün bitmiş saatleri tek tek gösterilmez; listenin üstünde tek satırla söylenir.
  const pastCount = slots.filter((slot) => slot.state === 'past').length;
  const visibleSlots = slots.filter((slot) => slot.state !== 'past');

  const openSlot = (slot: Slot) => {
    if (slot.state === 'free') {
      router.push({ pathname: '/studio-booking', params: { day, start: slot.start, end: slot.end } });
    } else if ((slot.state === 'mine' || slot.state === 'pending') && slot.booking) {
      setCancelling(slot.booking);
    }
  };
  // Kendi isteğine dokununca iptal penceresi (task 24).
  const [cancelling, setCancelling] = useState<MyBooking | null>(null);
  const [cancelBusy, setCancelBusy] = useState(false);
  const confirmCancel = async () => {
    if (!cancelling) return;
    setCancelBusy(true);
    try {
      await cancelBooking(cancelling.id);
      showToast(cancelling.status === 'pending' ? 'İsteğin iptal edildi' : 'Rezervasyonun iptal edildi');
      setCancelling(null);
    } catch (error) {
      console.error('Rezervasyon iptal edilemedi', error);
      showToast('İptal olmadı, bir daha dener misin?');
      reload();
    } finally {
      setCancelBusy(false);
    }
  };

  return (
    <TabScene>
      <SafeAreaView style={styles.screen} edges={['top']}>
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={plan.refreshing} onRefresh={plan.refresh} tintColor={RENK.metin} colors={[RENK.metin]} />}
        >
          <ScreenHeader title="Stüdyo" subtitle={room?.name} />

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.dayScroll}
            contentContainerStyle={styles.dayRow}
            accessibilityRole="radiogroup"
            accessibilityLabel="Gün seç"
            testID="studio-days"
          >
            {days.map((item, index) => {
              const active = item === day;
              const date = Number(item.slice(8));
              const top = index === 0 ? 'Bugün' : index === 1 ? 'Yarın' : SHORT_WEEKDAYS[weekdayOf(item)];
              return (
                <Pressable
                  key={item}
                  testID={`studio-day-${item}`}
                  onPress={() => setDay(item)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  accessibilityLabel={`${top}, ${date} ${MONTHS[Number(item.slice(5, 7)) - 1]}`}
                  style={({ pressed }) => [styles.dayChip, active && styles.dayChipActive, pressed && styles.pressed]}
                >
                  <Text style={[styles.dayTop, active && styles.dayTextActive]}>{top}</Text>
                  <Text style={[styles.dayNumber, active && styles.dayTextActive]}>{date}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {!current ? (
            plan.failed && !plan.loading ? (
              <StatusMessage
                testID="studio-error"
                icon="wifi-off"
                title="Plan şu an gelmedi"
                body="Bağlantını kontrol edip tekrar dene."
                actionLabel="Tekrar dene"
                onAction={reload}
              />
            ) : (
              <ActivityIndicator color={RENK.metin} style={styles.loading} accessibilityLabel="Plan yükleniyor" />
            )
          ) : current.noPermission ? (
            <StatusMessage testID="studio-no-permission" icon="studio" title="Stüdyo planı sana kapalı" body="Plan ve rezervasyon katılımcı, mentor ve program ekibine açık." />
          ) : !room ? (
            <StatusMessage testID="studio-no-room" icon="studio" title="Stüdyo şu an kapalı" body="Açık bir oda yok; program ekibi açınca burada görünür." />
          ) : (
            <>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryText}>
                {`${room.opensAt}–${room.closesAt} · `}
                <Text style={styles.summaryStrong}>{freeCount > 0 ? `${freeCount} boş saat` : 'Boş saat yok'}</Text>
              </Text>
            </View>

            <View style={styles.slots} testID="studio-slots">
              {pastCount > 0 ? (
                <Text style={styles.pastNote}>
                  {visibleSlots.length > 0 ? 'Geçen saatler gösterilmiyor.' : 'Bugünün saatleri bitti; başka bir gün seç.'}
                </Text>
              ) : null}
              {visibleSlots.map((slot) => {
                const look = SLOT_LOOK[slot.state];
                const free = slot.state === 'free';
                const own = slot.state === 'mine' || slot.state === 'pending';
                const detail = slot.state === 'mine' || slot.state === 'pending' ? slot.booking?.purpose : null;
                return (
                  <View key={slot.start} style={styles.slotRow}>
                    <Text style={[styles.slotTime, slot.state === 'past' && styles.slotTimePast]}>{slot.start}</Text>
                    <Pressable
                      testID={`studio-slot-${slot.start}`}
                      onPress={free || own ? () => openSlot(slot) : undefined}
                      disabled={!free && !own}
                      accessibilityRole={free || own ? 'button' : 'text'}
                      accessibilityLabel={`${slot.start}–${slot.end}, ${look.label}${detail ? `, ${detail}` : ''}`}
                      accessibilityHint={free ? 'Bu saat için rezervasyon isteği açar' : own ? 'İptal etmek için açar' : undefined}
                      style={({ pressed }) => [styles.slotCard, look.card, pressed && styles.pressed]}
                    >
                      {look.icon ? <Icon name={look.icon} color={look.iconColor} size={16} bold /> : null}
                      <View style={styles.slotTexts}>
                        <Text style={[styles.slotLabel, { color: look.text }]}>{free ? 'Boş · Ayır' : look.label}</Text>
                        {detail ? (
                          <Text style={[styles.slotDetail, { color: look.text }]} numberOfLines={1}>
                            {detail}
                          </Text>
                        ) : null}
                      </View>
                    </Pressable>
                  </View>
                );
              })}
            </View>
            </>
          )}
        </ScrollView>
      </SafeAreaView>
      <GlassSheet
        visible={cancelling !== null}
        title={cancelling?.status === 'pending' ? 'İsteği iptal et' : 'Rezervasyonu iptal et'}
        description={
          cancelling
            ? `${cancelling.start}–${cancelling.end} · ${cancelling.purpose}. İptal edersen saat yeniden boşalır.`
            : undefined
        }
        confirmLabel="İptal et"
        cancelLabel="Vazgeç"
        busy={cancelBusy}
        onConfirm={() => void confirmCancel()}
        onCancel={() => setCancelling(null)}
      />
    </TabScene>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: BOTTOM_BAR_SPACE,
    gap: 16,
  },
  pressed: { opacity: 0.7 },
  dayScroll: { marginHorizontal: -16, flexGrow: 0 },
  dayRow: { paddingHorizontal: 16, gap: 8, paddingVertical: 2 },
  dayChip: {
    width: 58,
    paddingVertical: 10,
    borderRadius: 18,
    alignItems: 'center',
    gap: 2,
    backgroundColor: 'rgba(255,255,255,0.75)',
    borderWidth: 1,
    borderColor: 'rgba(17,24,39,0.08)',
  },
  dayChipActive: { backgroundColor: RENK.metin, borderColor: RENK.metin },
  dayTop: { fontFamily: FONT.semibold, fontSize: 12, color: RENK.ikincil },
  dayNumber: { fontFamily: FONT.bold, fontSize: 18, lineHeight: 22, color: RENK.metin },
  dayTextActive: { color: '#FFFFFF' },
  summaryRow: { flexDirection: 'row', alignItems: 'center' },
  summaryText: { fontFamily: FONT.medium, fontSize: 14, color: RENK.ikincil },
  summaryStrong: { fontFamily: FONT.bold, color: RENK.metin },
  slots: { gap: 8 },
  slotRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  slotTime: { width: 44, fontFamily: FONT.semibold, fontSize: 13, color: RENK.metin, fontVariant: ['tabular-nums'] },
  slotTimePast: { color: 'rgba(96,105,123,0.55)' },
  slotCard: {
    flex: 1,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  slotTexts: { flex: 1, minWidth: 0, gap: 1 },
  slotLabel: { fontFamily: FONT.bold, fontSize: 15, lineHeight: 20 },
  slotDetail: { fontFamily: FONT.regular, fontSize: 12, lineHeight: 16, opacity: 0.85 },
  loading: { paddingVertical: 32 },
  pastNote: { fontFamily: FONT.medium, fontSize: 13, color: RENK.ikincil, marginBottom: 2 },
});
