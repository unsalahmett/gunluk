import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { squadIdentity } from '../feed/squad-identity';
import { RENK } from '../giris/tema';
import { isIstanbulNight } from '../lib/istanbul-time';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import Icon from '../ui/Icon';
import ScreenHeader from '../ui/ScreenHeader';
import { GREETING_LINES, istanbulHour, nextTurn, parseTurn, slotAt, type GreetingSlot, type GreetingTurn } from './greeting-lines';
import { fetchGreeting } from './greeting-query';
import { useSectionData } from './today-refresh';
import TodaySection from './TodaySection';

/**
 * Bugün · selamlama (revizyon task 05): "Selam, Sueda." ve saat dilimine göre sırayla gelen cümle (greeting-lines.ts); altında program günü, sprint ve ekip
 * küçük etiketler hâlinde. Program dışı günde gün numarası yerine "Program dışı gün" yazar.
 * Ekranın başlığı da budur: ayrı "Bugün" başlığı yok. Selamlama diğer ana sekmelerle aynı başlık bileşeniyle
 * (ScreenHeader, R · T-02) çizilir; zil ve profil ScreenHeader'ın kendisinden gelir, uzun adda başlık iki satıra iner.
 */
export default function GreetingSection({ right }: { right?: ReactNode }) {
  const load = useCallback(() => fetchGreeting(), []);
  const { data, failed, reload } = useSectionData(load);
  const line = useGreetingLine();
  const sky = useSky();
  const squad = squadIdentity(data?.squadName ?? null);

  return (
    <TodaySection testID="today-greeting" failed={failed && !data} onRetry={reload}>
      <View style={styles.wrap}>
        <ScreenHeader
          title={data?.firstName ? `Selam, ${data.firstName}.` : 'Selam.'}
          titleAccessory={<Icon name={sky} color={RENK.vurgu} size={38} />}
          titleLines={2}
          right={right}
        />
        {/* Cümle sırası cihazdan okunana dek boş satır: başlık altındaki yer kaymasın. */}
        <Text style={styles.line} testID="today-greeting-line">
          {line ?? ' '}
        </Text>
        {data ? (
          <View style={styles.chips}>
            {data.programDayUnknown ? null : data.programDay !== null ? (
              <Chip testID="today-program-day" icon="calendar" label={data.programDayTitle ? `${data.programDay}. gün · ${data.programDayTitle}` : `${data.programDay}. gün`} />
            ) : (
              <Chip testID="today-program-day" icon="calendar" label="Program dışı gün" muted />
            )}
            {/* Revize (Şükran/Eda, 23 Aralık): sprint etiketi kaldırıldı. */}
            {data.squadName ? (
              <View testID="today-squad" style={[styles.chip, { backgroundColor: squad?.soft ?? RENK.bgMuted }]}>
                <View style={[styles.dot, { backgroundColor: squad?.color ?? RENK.pasifIkon }]} />
                <Text style={[styles.chipText, { color: squad?.color ?? RENK.metin }]} numberOfLines={1}>
                  {data.squadName}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
    </TodaySection>
  );
}

/**
 * Revize (Şükran, 23 Aralık): selamlamanın yanında saate göre gökyüzü: 06.00–19.00 güneş, 19.00–06.00 ay. İkon, alttaki sekmeyle aynı çizim.
 * Saat kuralı alttaki "Bugün" sekmesiyle aynıdır (isIstanbulNight); dakikada bir bakılır.
 */
function useSky(): 'sun' | 'moon' {
  const [night, setNight] = useState(() => isIstanbulNight(new Date().toISOString()));
  useEffect(() => {
    const timer = setInterval(() => setNight(isIstanbulNight(new Date().toISOString())), 60_000);
    return () => clearInterval(timer);
  }, []);
  return night ? 'moon' : 'sun';
}

const GREETING_TURN_KEY = 'gunluk.greetingTurn';

// Cümle her açılışta (uygulama süreci) bir kez seçilir: Bugün yeniden çizilince ya da sekmeye dönülünce değişmez.
// Uygulama açıkken saat dilimi değişirse yeni dilimin cümlesi seçilir (dilimin 1. cümlesi).
let chosen: { slot: GreetingSlot; turn: Promise<GreetingTurn> } | null = null;

function chooseTurn(slot: GreetingSlot): Promise<GreetingTurn> {
  if (chosen?.slot === slot) return chosen.turn;
  const turn = AsyncStorage.getItem(GREETING_TURN_KEY)
    .then((raw) => {
      const next = nextTurn(parseTurn(raw), slot);
      AsyncStorage.setItem(GREETING_TURN_KEY, JSON.stringify(next)).catch((error: unknown) => {
        console.error('Selamlama sırası kaydedilemedi', error);
      });
      return next;
    })
    .catch((error: unknown): GreetingTurn => {
      console.error('Selamlama sırası okunamadı', error);
      return { slot, index: 0 };
    });
  chosen = { slot, turn };
  return turn;
}

function useGreetingLine(): string | null {
  const slot = slotAt(istanbulHour());
  const [turn, setTurn] = useState<GreetingTurn | null>(null);
  useEffect(() => {
    let alive = true;
    void chooseTurn(slot).then((next) => {
      if (alive) setTurn(next);
    });
    return () => {
      alive = false;
    };
  }, [slot]);
  return turn?.slot === slot ? GREETING_LINES[slot][turn.index] : null;
}

function Chip({ icon, label, muted, testID }: { icon: 'calendar' | 'flag'; label: string; muted?: boolean; testID: string }) {
  return (
    <View testID={testID} style={styles.chip}>
      <Icon name={icon} color={muted ? RENK.pasifIkon : RENK.metin} size={14} />
      <Text style={[styles.chipText, muted && styles.chipMuted]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  line: {
    fontFamily: FONT.medium,
    fontSize: 15,
    lineHeight: 20,
    color: RENK.ikincil,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 30,
    paddingHorizontal: 11,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.78)',
    maxWidth: '100%',
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  chipText: { fontFamily: FONT.semibold, fontSize: 13, color: RENK.metin },
  chipMuted: { color: RENK.ikincil },
});
