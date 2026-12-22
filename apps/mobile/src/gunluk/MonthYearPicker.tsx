import { useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';

import { monthOf, type MonthRef } from '../calendar/calendar-grid';
import { RENK } from '../giris/tema';
import { useReducedMotion } from '../lib/use-reduced-motion';
import { MONTHS } from '../records/record-date';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import GlassButton from '../ui/glass/GlassButton';

type Props = {
  /** Takvimde açık olan ay; tekerlekler bu ayda açılır. */
  month: MonthRef;
  today: string;
  /** Program başlangıcı: öncesindeki aylar soluk, seçilirse başlangıç ayına gidilir. Bilinmiyorsa kısıt yok. */
  programStart: string | null;
  onSelect: (month: MonthRef) => void;
};

/** Bir satırın yüksekliği ve görünen satır sayısı (ortadaki seçili, üstte ve altta ikişer). */
const ROW = 40;
const VISIBLE = 5;
const PAD = ((VISIBLE - 1) / 2) * ROW;
/** Bugünden sonra gösterilen yıl sayısı. Yerel deneme: program bitişi bilinmiyor. */
const FUTURE_YEARS = 1;

const monthIndex = (ref: MonthRef) => ref.year * 12 + ref.month - 1;

/**
 * Takvim kartının içinde açılan ay/yıl tekerleği (saat seçicisi gibi): solda ay, sağda yıl döner; ortadaki şeritte duran
 * seçilir, "Git" o aya götürür. Ay ay geri gitmeden doğrudan istenen aya atlanır.
 */
export default function MonthYearPicker({ month, today, programStart, onSelect }: Props) {
  const current = monthOf(today);
  const start = programStart ? monthOf(programStart) : null;
  const firstYear = Math.min(start?.year ?? current.year - 1, month.year);
  const lastYear = Math.max(current.year + FUTURE_YEARS, month.year);
  const years = Array.from({ length: lastYear - firstYear + 1 }, (_, index) => firstYear + index);

  const [monthPick, setMonthPick] = useState(month.month - 1);
  // Yıl sırası değil yılın kendisi tutulur: program başlangıcı sonradan gelince liste değişse de seçim kaymaz.
  const [yearValue, setYearValue] = useState(month.year);
  const yearPick = Math.max(0, years.indexOf(yearValue));
  const picked = { year: years[yearPick], month: monthPick + 1 };
  const beforeStart = start !== null && monthIndex(picked) < monthIndex(start);
  const target = beforeStart && start ? start : picked;

  return (
    <View style={styles.wrap}>
      <View style={styles.wheels}>
        {/* Seçili satırın şeridi iki tekerleğin arkasında tek parça durur. */}
        <View pointerEvents="none" style={styles.band} />
        <Wheel
          label="Ay"
          items={MONTHS}
          index={monthPick}
          faded={(index) => start !== null && monthIndex({ year: picked.year, month: index + 1 }) < monthIndex(start)}
          onChange={setMonthPick}
          flex={1.4}
          loop
        />
        <Wheel
          key={years.join(',')}
          label="Yıl"
          items={years.map(String)}
          index={yearPick}
          faded={(index) => start !== null && years[index] < start.year}
          onChange={(index) => setYearValue(years[index])}
          flex={1}
        />
      </View>
      <GlassButton
        testID="calendar-go"
        label={beforeStart ? 'Program başlangıcına git' : 'Git'}
        accessibilityLabel={`${MONTHS[target.month - 1]} ${target.year} ayına git`}
        onPress={() => onSelect(target)}
      />
    </View>
  );
}

/** Döngülü tekerlekte liste kaç kez tekrarlanır; kullanıcı kenara yaklaşınca sessizce ortadaki kopyaya dönülür. */
const LOOP_COPIES = 7;

function Wheel({
  label,
  items,
  index,
  faded,
  onChange,
  flex,
  loop = false,
}: {
  label: string;
  items: readonly string[];
  index: number;
  faded: (index: number) => boolean;
  onChange: (index: number) => void;
  flex: number;
  /** Sondan sonra başa döner (Aralık'tan sonra Ocak). */
  loop?: boolean;
}) {
  const reduced = useReducedMotion();
  const count = items.length;
  const copies = loop ? LOOP_COPIES : 1;
  const middle = loop ? Math.floor(LOOP_COPIES / 2) * count : 0;
  const rows = Array.from({ length: count * copies }, (_, row) => row);
  const scrollRef = useRef<ScrollViewInstance>(null);
  // Tekerleğin şu an durduğu satır (kopyalar dahil); yalnız işleyicilerde okunur.
  const position = useRef(middle + index);
  const [scrollY] = useState(() => new Animated.Value((middle + index) * ROW));

  const goTo = (row: number, animated: boolean) => {
    position.current = row;
    scrollRef.current?.scrollTo({ y: row * ROW, animated });
  };

  const settle = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const row = Math.max(0, Math.min(rows.length - 1, Math.round(event.nativeEvent.contentOffset.y / ROW)));
    const value = row % count;
    position.current = row;
    // Kenar kopyalara yaklaşınca aynı aya ortadaki kopyada geçilir; göz fark etmez, tekerlek sonsuz döner.
    if (loop && (row < count || row >= rows.length - count)) goTo(middle + value, false);
    if (value !== index) onChange(value);
  };

  const step = (delta: number) => {
    const row = loop ? position.current + delta : Math.max(0, Math.min(count - 1, position.current + delta));
    goTo(row, !reduced);
    onChange(((row % count) + count) % count);
  };

  return (
    <View
      style={[styles.wheel, { flex }]}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: items[index] }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(event) => step(event.nativeEvent.actionName === 'increment' ? 1 : -1)}
    >
      <Animated.ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
        snapToInterval={ROW}
        decelerationRate="fast"
        contentOffset={{ x: 0, y: (middle + index) * ROW }}
        contentContainerStyle={styles.wheelContent}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true })}
        onMomentumScrollEnd={settle}
        onScrollEndDrag={(event) => {
          // Parmak hızsız bırakılırsa momentum olayı gelmez; konum burada okunur.
          if (Math.abs(event.nativeEvent.velocity?.y ?? 0) < 0.05) settle(event);
        }}
      >
        {rows.map((row) => {
          const value = row % count;
          const input = [-2, -1, 0, 1, 2].map((offset) => (row + offset) * ROW);
          // Ortadan uzaklaştıkça satır soluklaşır, küçülür ve tekerlek gibi yana yatar.
          const opacity = scrollY.interpolate({ inputRange: input, outputRange: [0.2, 0.45, 1, 0.45, 0.2], extrapolate: 'clamp' });
          const scale = scrollY.interpolate({ inputRange: input, outputRange: [0.84, 0.92, 1, 0.92, 0.84], extrapolate: 'clamp' });
          const rotateX = scrollY.interpolate({
            inputRange: input,
            outputRange: ['-48deg', '-24deg', '0deg', '24deg', '48deg'],
            extrapolate: 'clamp',
          });
          return (
            <Pressable
              key={row}
              onPress={() => {
                goTo(row, !reduced);
                onChange(value);
              }}
              importantForAccessibility="no"
            >
              <Animated.View style={[styles.row, { opacity, transform: [{ perspective: 400 }, { rotateX }, { scale }] }]}>
                <Text style={[styles.rowText, value === index && styles.rowTextActive, faded(value) && styles.rowFaded]}>
                  {items[value]}
                </Text>
              </Animated.View>
            </Pressable>
          );
        })}
      </Animated.ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 4, paddingTop: 2, paddingBottom: 4, gap: 14 },
  wheels: { flexDirection: 'row', height: ROW * VISIBLE, gap: 8 },
  band: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: PAD,
    height: ROW,
    borderRadius: 14,
    backgroundColor: RENK.bgMuted,
  },
  wheel: { height: ROW * VISIBLE, overflow: 'hidden' },
  wheelContent: { paddingVertical: PAD },
  row: { height: ROW, alignItems: 'center', justifyContent: 'center' },
  rowText: { fontFamily: FONT.semibold, fontSize: 18, lineHeight: 24, color: RENK.metin },
  rowTextActive: { fontFamily: FONT.bold },
  rowFaded: { color: '#B8BDC9' },
});
