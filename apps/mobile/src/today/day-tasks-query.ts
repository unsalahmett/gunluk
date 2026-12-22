// R · T-04b · Bugün: görevler kartı ve günün görev listesi.
// Kaynak divizyon-veri #328: gunluk.my_day_tasks(p_day), gunluk.my_day_task_counts(p_day) ve gunluk.personal_tasks.
// Liste ve sayı yalnız oturumdaki kişinin verisini döner. Kişisel görevlere doğrudan yazılır; RLS kişinin yalnız kendi
// satırına izin verir, user_id sunucuda auth.uid() ile dolar (başkası adına görev eklenemez).

import { supabase } from '../lib/supabase';
import {
  parseDayTaskCounts,
  parseDayTasks,
  type DayTask,
  type DayTaskCountRow,
  type DayTaskCounts,
  type DayTaskRow,
} from './day-tasks-parse';

export type { DayEvent, DayTask, DayTaskCounts, PersonalTask } from './day-tasks-parse';

/** Görev başlığının en uzun hâli (veritabanındaki sınırla aynı). */
export const TASK_TITLE_MAX_LENGTH = 120;

/** Seçilen günün listesi ("YYYY-AA-GG"); gün verilmezse bugün (İstanbul). */
export async function fetchDayTasks(day: string): Promise<DayTask[]> {
  const { data, error } = await supabase.schema('gunluk').rpc('my_day_tasks', { p_day: day });
  if (error) throw error;
  return parseDayTasks(data as DayTaskRow[] | null);
}

/** Bugünün kartı: tamamlanan / sayılan görev. */
export async function fetchDayTaskCounts(): Promise<DayTaskCounts> {
  const { data, error } = await supabase.schema('gunluk').rpc('my_day_task_counts', {});
  if (error) throw error;
  return parseDayTaskCounts(data as DayTaskCountRow[] | null);
}

export async function addPersonalTask(title: string, dueOn: string): Promise<void> {
  const { error } = await supabase.schema('gunluk').from('personal_tasks').insert({ title: title.trim(), due_on: dueOn });
  if (error) throw error;
}

export async function setPersonalTaskCompleted(taskId: string, completed: boolean): Promise<void> {
  const { error } = await supabase
    .schema('gunluk')
    .from('personal_tasks')
    .update({ completed_at: completed ? new Date().toISOString() : null })
    .eq('id', taskId);
  if (error) throw error;
}

export async function deletePersonalTask(taskId: string): Promise<void> {
  const { error } = await supabase.schema('gunluk').from('personal_tasks').delete().eq('id', taskId);
  if (error) throw error;
}
