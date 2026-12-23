import { useState } from 'react';
import { Animated, Modal, Pressable, StyleSheet, View } from 'react-native';

import {
  WEEKDAY_HEADERS,
  addMonths,
  buildMonthCells,
  dateKey,
  formatDayMonth,
  formatMonthTitle,
  isSameMonth,
  monthOf,
  type MonthRef,
} from '../calendar/calendar-grid';
import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import GlassView from '../ui/glass/GlassView';
import { useSheetRise } from '../ui/glass/use-sheet-rise';
import Icon from '../ui/Icon';

// Anlık Akış gün seçici (revizyon task 18): Bugün, Dün ve bir tarih. Varsayılan Bugün.
// Tarih alttan açılan küçük bir takvimle seçilir; paylaşım olan günlerin altında turuncu nokta, ileri günler kapalı.
// Günler "YYYY-MM-DD" (İstanbul günü) olarak taşınır.

/** "2026-12-19" -> "2026-12-18". */
export function previousDay(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  const prev = new Date(Date.UTC(year, month - 1, day - 1));
  return dateKey({ year: prev.getUTCFullYear(), month: prev.getUTCMonth() + 1 }, prev.getUTCDate());
}

type Props = {
  value: string;
  today: string;
  /** Paylaşım olan günler; takvimde noktayla gösterilir. */
  daysWithPosts: ReadonlySet<string>;
  onChange: (date: string) => void;
};

export default function LiveDayPicker({ value, today, daysWithPosts, onChange }: Props) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const yesterday = previousDay(today);
  const custom = value !== today && value !== yesterday;

  return (
    <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel="Gün seç">
      <Chip testID="live-day-today" label="Bugün" active={value === today} onPress={() => onChange(today)} />
      <Chip testID="live-day-yesterday" label="Dün" active={value === yesterday} onPress={() => onChange(yesterday)} />
      <Chip
        testID="live-day-pick"
        label={custom ? formatDayMonth(value) : 'Tarih seç'}
        icon
        active={custom}
        onPress={() => setSheetOpen(true)}
      />
      <DateSheet
        visible={sheetOpen}
        value={value}
        today={today}
        daysWithPosts={daysWithPosts}
        onClose={() => setSheetOpen(false)}
        onPick={(date) => {
          setSheetOpen(false);
          onChange(date);
        }}
      />
    </View>
  );
}

function Chip({ testID, label, active, icon, onPress }: { testID: string; label: string; active: boolean; icon?: boolean; onPress: () => void }) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: active }}
      style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && styles.pressed]}
    >
      {icon ? <Icon name="calendar" color={active ? '#FFFFFF' : RENK.ikincil} size={14} bold={active} /> : null}
      <Text style={[styles.label, active && styles.labelActive]}>{label}</Text>
      {icon ? <Icon name="chevron-down" color={active ? '#FFFFFF' : RENK.ikincil} size={14} /> : null}
    </Pressable>
  );
}

type SheetProps = {
  visible: boolean;
  value: string;
  today: string;
  daysWithPosts: ReadonlySet<string>;
  onClose: () => void;
  onPick: (date: string) => void;
};

function DateSheet({ visible, value, today, daysWithPosts, onClose, onPick }: SheetProps) {
  // Revize (Şükran, 23 Aralık): `slide` karartmayı da pencereyle birlikte kaydırıyor, arkada siyah bir blok
  // yükseliyordu. Karartma yerinde solar, pencere alttan kayar; hareket azaltılmışsa yerinde belirir (revizyon 30).
  const riseStyle = useSheetRise(visible);
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel="Kapat">
        <Animated.View style={riseStyle}>
        <Pressable onPress={() => undefined} accessibilityViewIsModal style={styles.sheetWrap}>
          <GlassView variant="clear" radius={28} style={styles.sheet}>
            {/* Her açılışta seçili günün ayından başlasın diye takvim pencereyle birlikte kurulur. */}
            {visible ? <MonthGrid value={value} today={today} daysWithPosts={daysWithPosts} onPick={onPick} /> : null}
            <Pressable testID="live-day-close" onPress={onClose} accessibilityRole="button" style={({ pressed }) => [styles.cancel, pressed && styles.pressed]}>
              <Text style={styles.cancelText}>Vazgeç</Text>
            </Pressable>
          </GlassView>
        </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

function MonthGrid({ value, today, daysWithPosts, onPick }: { value: string; today: string; daysWithPosts: ReadonlySet<string>; onPick: (date: string) => void }) {
  const [month, setMonth] = useState<MonthRef>(() => monthOf(value));
  const atCurrentMonth = isSameMonth(month, monthOf(today));
  const cells = buildMonthCells(month);

  return (
    <View style={styles.grid}>
      <View style={styles.monthBar}>
        <Text style={styles.sheetTitle} accessibilityRole="header">
          Gün seç
        </Text>
        <View style={styles.monthNav}>
          <Pressable
            testID="live-month-prev"
            onPress={() => setMonth((current) => addMonths(current, -1))}
            accessibilityRole="button"
            accessibilityLabel="Önceki ay"
            hitSlop={8}
            style={({ pressed }) => [styles.navButton, pressed && styles.pressed]}
          >
            <Icon name="chevron-left" color={RENK.metin} size={18} />
          </Pressable>
          <Text style={styles.monthTitle}>{formatMonthTitle(month)}</Text>
          <Pressable
            testID="live-month-next"
            onPress={() => setMonth((current) => addMonths(current, 1))}
            disabled={atCurrentMonth}
            accessibilityRole="button"
            accessibilityLabel="Sonraki ay"
            accessibilityState={{ disabled: atCurrentMonth }}
            hitSlop={8}
            style={({ pressed }) => [styles.navButton, atCurrentMonth && styles.disabled, pressed && styles.pressed]}
          >
            <Icon name="chevron-right" color={RENK.metin} size={18} />
          </Pressable>
        </View>
      </View>

      <View style={styles.weekRow}>
        {WEEKDAY_HEADERS.map((day) => (
          <Text key={day} style={styles.weekday}>
            {day}
          </Text>
        ))}
      </View>
      <View style={styles.cells}>
        {cells.map((day, index) => {
          if (day === null) return <View key={`empty-${index}`} style={styles.cell} />;
          const date = dateKey(month, day);
          const future = date > today;
          const selected = date === value;
          const isToday = date === today;
          const hasPosts = daysWithPosts.has(date);
          return (
            <Pressable
              key={date}
              testID={`live-day-${date}`}
              onPress={() => onPick(date)}
              disabled={future}
              accessibilityRole="button"
              accessibilityLabel={`${formatDayMonth(date)}${hasPosts ? ', paylaşım var' : ''}`}
              accessibilityState={{ selected, disabled: future }}
              style={styles.cell}
            >
              {({ pressed }) => (
                <View style={[styles.day, isToday && styles.dayToday, selected && styles.daySelected, pressed && styles.pressed]}>
                  <Text style={[styles.dayText, future && styles.dayFuture, selected && styles.dayTextSelected]}>{day}</Text>
                  {hasPosts ? <View style={[styles.dot, selected && styles.dotSelected]} /> : null}
                </View>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, paddingVertical: 2 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.75)',
    borderWidth: 1,
    borderColor: 'rgba(17,24,39,0.08)',
  },
  chipActive: { backgroundColor: RENK.metin, borderColor: RENK.metin },
  label: { fontFamily: FONT.semibold, fontSize: 14, color: RENK.ikincil },
  labelActive: { color: '#FFFFFF', fontFamily: FONT.bold },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.3 },

  scrim: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(30,34,40,0.32)' },
  sheetWrap: { padding: 12, paddingBottom: 22 },
  sheet: { padding: 20, gap: 14, backgroundColor: 'rgba(255,255,255,0.78)' },
  grid: { gap: 8 },
  monthBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sheetTitle: { fontFamily: FONT.bold, fontSize: 20, lineHeight: 26, color: RENK.metin },
  monthNav: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  navButton: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(118,118,128,0.12)' },
  monthTitle: { fontFamily: FONT.semibold, fontSize: 15, color: RENK.metin, minWidth: 104, textAlign: 'center' },
  weekRow: { flexDirection: 'row', marginTop: 4 },
  weekday: { flex: 1, textAlign: 'center', fontFamily: FONT.semibold, fontSize: 12, color: RENK.ikincil },
  cells: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, height: 46, alignItems: 'center', justifyContent: 'center' },
  day: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  dayToday: { borderWidth: 1.5, borderColor: RENK.turuncuAcik },
  daySelected: { backgroundColor: RENK.metin, borderColor: RENK.metin },
  dayText: { fontFamily: FONT.semibold, fontSize: 15, color: RENK.metin },
  dayTextSelected: { color: '#FFFFFF', fontFamily: FONT.bold },
  dayFuture: { color: 'rgba(96,105,123,0.35)' },
  dot: { position: 'absolute', bottom: 5, width: 5, height: 5, borderRadius: 3, backgroundColor: RENK.turuncuKoyu },
  dotSelected: { backgroundColor: RENK.turuncuAcik },
  cancel: { minHeight: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: RENK.borderStrong },
  cancelText: { fontFamily: FONT.bold, fontSize: 16, color: RENK.metin },
});
