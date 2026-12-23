import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RENK } from '../giris/tema';
import { istanbulTimeOf } from '../lib/istanbul-time';
import { useAsyncData } from '../lib/use-async-data';
import { useReloadOnFocus } from '../lib/use-reload-on-focus';
import { ATTENDANCE_LABEL } from '../gunluk/event-attendance-query';
import { MONTHS } from '../records/record-date';
import { useToday } from '../records/use-today';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import { CARD_SHADOW } from '../ui/card-shadow';
import GlassButton from '../ui/glass/GlassButton';
import GlassField from '../ui/glass/GlassField';
import GlassSheet from '../ui/glass/GlassSheet';
import Icon from '../ui/Icon';
import ScreenTopBar from '../ui/ScreenTopBar';
import StackScene from '../ui/StackScene';
import StatusMessage from '../ui/StatusMessage';
import { showToast } from '../ui/toast';
import { useKeyboardHeight } from '../ui/use-keyboard-height';
import { carriedLabel, countDayTasks } from './day-tasks-parse';
import {
  addPersonalTask,
  deletePersonalTask,
  fetchDayTasks,
  setPersonalTaskCompleted,
  TASK_TITLE_MAX_LENGTH,
  type DayEvent,
  type DayTask,
  type PersonalTask,
} from './day-tasks-query';

/** Görev eklerken seçilebilen günler: bugün ve sonraki 6 gün. */
const DUE_DAY_COUNT = 7;
const WEEKDAYS_SHORT = ['Pz', 'Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct'];

function addDays(day: string, count: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

function dayLabel(day: string, today: string): string {
  if (day === today) return 'Bugün';
  if (day === addDays(today, 1)) return 'Yarın';
  const weekday = WEEKDAYS_SHORT[new Date(`${day}T00:00:00Z`).getUTCDay()];
  return `${weekday} ${Number(day.slice(8, 10))}`;
}

function longDate(day: string): string {
  return `${Number(day.slice(8, 10))} ${MONTHS[Number(day.slice(5, 7)) - 1]}`;
}

/**
 * R · T-04b · Bugünkü görevler: Bugün'deki görev kartından açılır. Üstte X / Y ve ilerleme çubuğu; altında önce
 * günün etkinlikleri (saat, ad, katılım etiketi; kişi işaretleyemez ve silemez), sonra kişisel görevler (işaretle,
 * sil; önceki günden taşınanlarda "Dünden" etiketi). En altta görev ekleme: başlık (zorunlu) ve gün (varsayılan bugün).
 * Kurallar divizyon-veri'de (docs/gunluk/bugun-gorevler.md); X / Y yalnız katılımı ölçülen etkinlikleri sayar.
 */
export default function DayTasksScreen() {
  const today = useToday();
  const insets = useSafeAreaInsets();
  // Revize (Şule, 23 Aralık): ikinci görevi eklerken yazma alanı klavyenin altında kalıyordu. Klavye açılınca alt boşluk
  // klavye kadar büyür ve sayfa sona (görev ekleme alanına) kayar.
  const keyboard = useKeyboardHeight();
  const scrollRef = useRef<ScrollViewInstance>(null);
  useEffect(() => {
    if (keyboard > 0) requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
  }, [keyboard]);
  const load = useCallback(() => fetchDayTasks(today), [today]);
  const result = useAsyncData(load);
  useReloadOnFocus(result.reload);

  // İşaretleme ve silme ekranda hemen görünür; sunucu hata verirse eski hâline döner.
  // Yerel değişiklik yalnız hangi sunucu listesine yapıldıysa onun üstünde geçerli; liste yeniden gelince o kazanır.
  const [local, setLocal] = useState<{ source: DayTask[] | null; tasks: DayTask[] | null } | null>(null);
  const tasks = local && local.source === result.data ? local.tasks : result.data;
  const setTasks = (change: (list: DayTask[] | null) => DayTask[] | null) =>
    setLocal((previous) => {
      const current = previous && previous.source === result.data ? previous.tasks : result.data;
      return { source: result.data, tasks: change(current) };
    });

  const toggle = (task: PersonalTask) => {
    const next = !task.completed;
    setTasks((list) => list?.map((item) => (item.key === task.key ? { ...item, completed: next } : item)) ?? null);
    setPersonalTaskCompleted(task.taskId, next).catch((error: unknown) => {
      console.error('Görev işaretlenemedi', error);
      setTasks((list) => list?.map((item) => (item.key === task.key ? { ...item, completed: task.completed } : item)) ?? null);
      Alert.alert('Görev güncellenemedi', 'Bağlantını kontrol edip tekrar dene.');
    });
  };

  // Silme onayı alttan açılan çekmecede (Ahmet, 23 Aralık: sistem penceresi yerine; Stüdyo iptaliyle aynı).
  const [removing, setRemoving] = useState<PersonalTask | null>(null);
  const remove = (task: PersonalTask) => setRemoving(task);
  const confirmRemove = () => {
    const task = removing;
    setRemoving(null);
    if (!task) return;
    setTasks((list) => list?.filter((item) => item.key !== task.key) ?? null);
    deletePersonalTask(task.taskId)
      .then(() => showToast('Görev silindi'))
      .catch((error: unknown) => {
        console.error('Görev silinemedi', error);
        setTasks((list) => (list ? [...list, task] : list));
        result.reload();
        Alert.alert('Görev silinemedi', 'Bağlantını kontrol edip tekrar dene.');
      });
  };

  const counts = tasks ? countDayTasks(tasks) : null;
  const events = tasks?.filter((task): task is DayEvent => task.kind === 'event') ?? [];
  const personal = tasks?.filter((task): task is PersonalTask => task.kind === 'personal') ?? [];

  return (
    <StackScene>
      <ScreenTopBar title="Bugünkü görevler" />
      {tasks === null && result.failed ? (
        <StatusMessage
          testID="day-tasks-error"
          title="Görevlerin yüklenemedi"
          body="Bağlantını kontrol edip tekrar dene."
          actionLabel="Tekrar dene"
          onAction={result.reload}
        />
      ) : tasks === null || counts === null ? (
        <ActivityIndicator color={RENK.metin} accessibilityLabel="Görevler yükleniyor" style={styles.loading} />
      ) : (
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={[styles.content, { paddingBottom: keyboard > 0 ? keyboard + 24 : 40 + insets.bottom }]}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl refreshing={result.refreshing} onRefresh={result.refresh} tintColor={RENK.metin} colors={[RENK.metin]} />
          }
        >
          <View
            testID="day-tasks-summary"
            style={[styles.card, styles.summaryCard]}
            accessible
            accessibilityLabel={`${longDate(today)}: ${counts.completed} / ${counts.total} görev tamamlandı`}
          >
            <Text style={styles.summaryDate}>{longDate(today)}</Text>
            <Text style={styles.bigCount}>
              {counts.completed}
              <Text style={styles.countUnit}> / {counts.total} tamamlandı</Text>
            </Text>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${counts.total ? Math.round((counts.completed / counts.total) * 100) : 0}%` }]} />
            </View>
          </View>

          {tasks.length === 0 ? (
            <Text testID="day-tasks-empty" style={styles.empty}>
              Bugün için görev ekleyebilirsin.
            </Text>
          ) : null}

          {events.length > 0 ? (
            <View style={styles.group}>
              <Text style={styles.groupTitle} accessibilityRole="header">
                Etkinlikler
              </Text>
              {events.map((event) => (
                <EventRow key={event.key} event={event} />
              ))}
            </View>
          ) : null}

          {personal.length > 0 ? (
            <View style={styles.group}>
              <Text style={styles.groupTitle} accessibilityRole="header">
                Görevlerim
              </Text>
              {personal.map((task) => (
                <TaskRow key={task.key} task={task} today={today} onToggle={toggle} onRemove={remove} />
              ))}
            </View>
          ) : null}

          <AddTaskForm today={today} onAdded={result.reload} />
        </ScrollView>
      )}
      <GlassSheet
        visible={removing !== null}
        title="Görevi sil"
        description={removing ? `“${removing.title}” listenden kalkar.` : undefined}
        confirmLabel="Sil"
        onConfirm={confirmRemove}
        onCancel={() => setRemoving(null)}
      />
    </StackScene>
  );
}

/** Etkinlik: saat ve ad; katılımı ölçülüyorsa tamamlandı işareti ve durum etiketi. Kişi işaretleyemez, silemez. */
function EventRow({ event }: { event: DayEvent }) {
  const time = event.endsAt
    ? `${istanbulTimeOf(event.startsAt)} – ${istanbulTimeOf(event.endsAt)}`
    : istanbulTimeOf(event.startsAt);
  const state = !event.counted ? '' : event.completed ? ', tamamlandı' : ', tamamlanmadı';
  const status = event.attendance ? `, ${ATTENDANCE_LABEL[event.attendance]}` : '';
  return (
    <View
      testID={`day-task-event-${event.eventId}`}
      style={[styles.card, styles.row]}
      accessible
      accessibilityLabel={`Etkinlik: ${time}, ${event.title}${status}${state}`}
    >
      {event.counted ? <CheckMark done={event.completed} /> : <Icon name="clock" color={RENK.ikincil} size={22} />}
      <View style={styles.rowBody}>
        <Text style={styles.time}>{time}</Text>
        <Text style={styles.title}>{event.title}</Text>
        {event.attendance ? (
          <View style={styles.chip}>
            <Text style={styles.chipText}>{ATTENDANCE_LABEL[event.attendance]}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

function TaskRow({
  task,
  today,
  onToggle,
  onRemove,
}: {
  task: PersonalTask;
  today: string;
  onToggle: (task: PersonalTask) => void;
  onRemove: (task: PersonalTask) => void;
}) {
  return (
    <View testID={`day-task-personal-${task.taskId}`} style={[styles.card, styles.row]}>
      <Pressable
        testID={`day-task-toggle-${task.taskId}`}
        onPress={() => onToggle(task)}
        hitSlop={8}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: task.completed }}
        accessibilityLabel={task.title}
        style={styles.rowMain}
      >
        <CheckMark done={task.completed} />
        <View style={styles.rowBody}>
          <Text style={[styles.title, task.completed && styles.titleDone]}>{task.title}</Text>
          {task.carriedOver ? (
            <View style={styles.chip}>
              <Text style={styles.chipText}>{carriedLabel(task.dueOn, today)}</Text>
            </View>
          ) : null}
        </View>
      </Pressable>
      <Pressable
        testID={`day-task-delete-${task.taskId}`}
        onPress={() => onRemove(task)}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={`${task.title} görevini sil`}
        style={({ pressed }) => [styles.deleteButton, pressed && styles.pressed]}
      >
        <Icon name="trash" color={RENK.ikincil} size={18} />
      </Pressable>
    </View>
  );
}

function CheckMark({ done }: { done: boolean }) {
  return (
    <View style={[styles.check, done && styles.checkDone]}>
      {done ? <Icon name="check" color="#FFFFFF" size={14} /> : null}
    </View>
  );
}

function AddTaskForm({ today, onAdded }: { today: string; onAdded: () => void }) {
  const [title, setTitle] = useState('');
  const [dueOn, setDueOn] = useState(today);
  const [busy, setBusy] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const days = Array.from({ length: DUE_DAY_COUNT }, (_, index) => addDays(today, index));
  // Gece yarısı geçince eski "bugün" seçili kalmasın.
  const chosen = dueOn < today ? today : dueOn;
  const missing = title.trim().length === 0;

  const submit = () => {
    setAttempted(true);
    if (missing || busy) return;
    setBusy(true);
    addPersonalTask(title, chosen)
      .then(() => {
        setTitle('');
        setAttempted(false);
        setDueOn(today);
        showToast(chosen === today ? 'Görev eklendi' : `Görev ${longDate(chosen)} gününe eklendi`);
        onAdded();
      })
      .catch((error: unknown) => {
        console.error('Görev eklenemedi', error);
        Alert.alert('Görev eklenemedi', 'Bağlantını kontrol edip tekrar dene. Yazdığın alanda duruyor.');
      })
      .finally(() => setBusy(false));
  };

  return (
    <View style={[styles.card, styles.form]} testID="day-task-form">
      <Text style={styles.groupTitle} accessibilityRole="header">
        Görev ekle
      </Text>
      <GlassField
        label="Başlık"
        value={title}
        onChangeText={setTitle}
        maxLength={TASK_TITLE_MAX_LENGTH}
        placeholder="Bugün ne yapacaksın?"
        hint={`${title.length} / ${TASK_TITLE_MAX_LENGTH}`}
        error={attempted && missing ? 'Zorunlu alan' : null}
        returnKeyType="done"
        onSubmitEditing={submit}
        testID="day-task-title"
      />
      <Text style={styles.fieldLabel}>Gün</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.days}>
        {days.map((day) => {
          const selected = day === chosen;
          return (
            <Pressable
              key={day}
              testID={`day-task-due-${day}`}
              onPress={() => setDueOn(day)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={day === today || day === addDays(today, 1) ? dayLabel(day, today) : longDate(day)}
              style={[styles.dayChip, selected && styles.dayChipSelected]}
            >
              <Text style={[styles.dayChipText, selected && styles.dayChipTextSelected]}>{dayLabel(day, today)}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <GlassButton testID="day-task-add" label="Ekle" busy={busy} onPress={submit} accessibilityLabel="Görevi ekle" />
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: 32 },
  content: { paddingHorizontal: 16, paddingTop: 4, gap: 14 },
  card: { borderRadius: 18, padding: 14, backgroundColor: RENK.yuzey, ...CARD_SHADOW },
  summaryCard: { backgroundColor: '#FFF8EC', padding: 18, gap: 6 },
  summaryDate: { fontFamily: FONT.semibold, fontSize: 15, lineHeight: 20, color: RENK.pasifIkon },
  bigCount: { fontFamily: FONT.bold, fontSize: 40, lineHeight: 48, color: RENK.metin },
  countUnit: { fontFamily: FONT.medium, fontSize: 17, color: RENK.pasifIkon },
  track: { height: 8, borderRadius: 4, backgroundColor: RENK.cizgi, overflow: 'hidden', marginTop: 6 },
  fill: { height: 8, borderRadius: 4, backgroundColor: RENK.turuncuKoyu },
  empty: { fontFamily: FONT.regular, fontSize: 15, lineHeight: 22, color: RENK.ikincil, textAlign: 'center' },
  group: { gap: 10 },
  groupTitle: { fontFamily: FONT.bold, fontSize: 17, lineHeight: 22, color: RENK.metin },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowBody: { flex: 1, gap: 4, alignItems: 'flex-start' },
  time: { fontFamily: FONT.semibold, fontSize: 13, lineHeight: 18, color: RENK.ikincil },
  title: { fontFamily: FONT.semibold, fontSize: 16, lineHeight: 22, color: RENK.metin },
  titleDone: { textDecorationLine: 'line-through', color: RENK.ikincil },
  chip: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2, backgroundColor: RENK.yumusak },
  chipText: { fontFamily: FONT.semibold, fontSize: 12, lineHeight: 16, color: RENK.metin },
  check: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: RENK.ikincil,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkDone: { borderColor: RENK.turuncuKoyu, backgroundColor: RENK.turuncuKoyu },
  deleteButton: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  form: { gap: 12 },
  fieldLabel: { fontFamily: FONT.semibold, fontSize: 14, lineHeight: 18, color: RENK.metin },
  days: { gap: 8 },
  dayChip: {
    paddingHorizontal: 14,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    backgroundColor: RENK.yumusak,
  },
  dayChipSelected: { backgroundColor: RENK.metin },
  dayChipText: { fontFamily: FONT.semibold, fontSize: 14, color: RENK.metin },
  dayChipTextSelected: { color: '#FFFFFF' },
});
