import "server-only";

import type { CalendarEvent, Iteration, Sprint } from "@/lib/program-calendar";
import { createClient } from "@/lib/supabase/server";

// 08 · GNL-8.5-T1 · Program takvimi listeleri: ortak.iterations, ortak.sprints, ortak.events (en yeni önce).
// Oturum açan herkes okur; yazma izni RLS'te (program / iterations | sprints | events).
// GEÇİCİ TİPLER: veritabanından üretilen tipler gelince (T35) bunlara bağlanır.

export type ProgramCalendarData = { iterations: Iteration[]; sprints: Sprint[]; events: CalendarEvent[] };

type IterationRow = { id: number; name: string; starts_on: string; ends_on: string };
type SprintRow = IterationRow & { iteration_id: number };
type EventRow = {
  id: number;
  title: string;
  kind: string;
  sprint_id: number | null;
  starts_at: string;
  ends_at: string | null;
};

export async function fetchProgramCalendar(): Promise<ProgramCalendarData> {
  const supabase = await createClient();
  const ortak = supabase.schema("ortak");

  const [iterations, sprints, events] = await Promise.all([
    ortak
      .from("iterations")
      .select("id, name, starts_on, ends_on")
      .order("starts_on", { ascending: false })
      .order("id", { ascending: false })
      .overrideTypes<IterationRow[], { merge: false }>(),
    ortak
      .from("sprints")
      .select("id, iteration_id, name, starts_on, ends_on")
      .order("starts_on", { ascending: false })
      .order("id", { ascending: false })
      .overrideTypes<SprintRow[], { merge: false }>(),
    ortak
      .from("events")
      .select("id, title, kind, sprint_id, starts_at, ends_at")
      .order("starts_at", { ascending: false })
      .order("id", { ascending: false })
      .overrideTypes<EventRow[], { merge: false }>(),
  ]);

  const error = iterations.error ?? sprints.error ?? events.error;
  if (error) {
    console.error("Panel: program takvimi okunamadı", { code: error.code, message: error.message });
    throw new Error("Program takvimi yüklenemedi.");
  }

  return {
    iterations: (iterations.data ?? []).map((i) => ({ id: i.id, name: i.name, startsOn: i.starts_on, endsOn: i.ends_on })),
    sprints: (sprints.data ?? []).map((s) => ({
      id: s.id,
      iterationId: s.iteration_id,
      name: s.name,
      startsOn: s.starts_on,
      endsOn: s.ends_on,
    })),
    events: (events.data ?? []).map((e) => ({
      id: e.id,
      title: e.title,
      kind: e.kind,
      sprintId: e.sprint_id,
      startsAt: e.starts_at,
      endsAt: e.ends_at,
    })),
  };
}
