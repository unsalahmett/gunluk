// 08 · GNL-8.5-T1 · Program takvimi: tipler, tür adları, doğrulama ve İstanbul saati dönüşümleri.
// Saf işlevler: form (istemci) ve sunucu işlemleri aynı denetimi kullanır; test için veritabanı gerekmez.

export const EVENT_KINDS = [
  { value: "program_gunu", label: "Program günü" },
  { value: "ders", label: "Ders" },
  { value: "demo", label: "Demo" },
  { value: "toplanti", label: "Toplantı" },
  { value: "diger", label: "Diğer" },
] as const;

export type EventKind = (typeof EVENT_KINDS)[number]["value"];

export const MAX_NAME_LENGTH = 200;

/** Tarihler YYYY-MM-DD. */
export type DateRange = { startsOn: string; endsOn: string };

export type Iteration = DateRange & { id: number; name: string };

export type Sprint = DateRange & { id: number; iterationId: number; name: string };

export type CalendarEvent = {
  id: number;
  title: string;
  kind: string;
  sprintId: number | null;
  /** timestamptz */
  startsAt: string;
  endsAt: string | null;
};

// Formların tuttuğu değerler (hepsi metin; boş = girilmedi).
export type IterationValues = { name: string; startsOn: string; endsOn: string };
export type SprintValues = IterationValues & { iterationId: string };
export type EventValues = {
  title: string;
  sprintId: string;
  kind: string;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
};

export type Validation<T> = { ok: true; value: T } | { ok: false; message: string };

export type IterationInput = DateRange & { name: string };
export type SprintInput = IterationInput & { iterationId: number };
export type EventInput = {
  title: string;
  kind: EventKind;
  sprintId: number;
  startsAt: string;
  endsAt: string | null;
};

export function eventKindLabel(kind: string): string {
  return EVENT_KINDS.find((k) => k.value === kind)?.label ?? kind;
}

export function isId(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

// Sunucu işlemleri herkese açık uç noktadır: gelen değerin türü çalışma anında denetlenir.
function text(input: unknown, key: string): string {
  if (typeof input !== "object" || input === null) return "";
  const value = (input as Record<string, unknown>)[key];
  return typeof value === "string" ? value.trim() : "";
}

function parseId(value: string): number | null {
  if (!/^[1-9]\d*$/.test(value)) return null;
  const id = Number(value);
  return isId(id) ? id : null;
}

/** YYYY-MM-DD biçiminde, takvimde var olan bir gün mü? */
export function isDate(value: string): boolean {
  if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function isTime(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

// Türkiye yıl boyu UTC+3 (yaz saati yok): girilen saat İstanbul duvar saatidir.
const ISTANBUL_OFFSET_MS = 3 * 60 * 60 * 1000;

/** İstanbul tarih ve saati → timestamptz (ISO, UTC). */
export function istanbulToIso(date: string, time: string): string {
  return new Date(`${date}T${time}:00+03:00`).toISOString();
}

/** timestamptz → İstanbul tarih (YYYY-MM-DD) ve saat (SS:DD). */
export function isoToIstanbul(timestamp: string): { date: string; time: string } {
  const shifted = new Date(new Date(timestamp).getTime() + ISTANBUL_OFFSET_MS).toISOString();
  return { date: shifted.slice(0, 10), time: shifted.slice(11, 16) };
}

/** "2026-12-01" → "01.12.2026" */
export function formatDate(date: string): string {
  return date.split("-").reverse().join(".");
}

/** Listede etkinliğin zamanı; aynı gün biten etkinlikte bitiş tarihi yinelenmez. */
export function formatEventTime(startsAt: string, endsAt: string | null): string {
  const start = isoToIstanbul(startsAt);
  const startText = `${formatDate(start.date)} ${start.time}`;
  if (!endsAt) return startText;
  const end = isoToIstanbul(endsAt);
  return `${startText} – ${end.date === start.date ? end.time : `${formatDate(end.date)} ${end.time}`}`;
}

/** Düzenleme formunun başlangıç değerleri. Aynı gün biten etkinlikte bitiş tarihi boş bırakılır. */
export function eventToValues(event: CalendarEvent): EventValues {
  const start = isoToIstanbul(event.startsAt);
  const end = event.endsAt ? isoToIstanbul(event.endsAt) : null;
  return {
    title: event.title,
    sprintId: event.sprintId === null ? "" : String(event.sprintId),
    kind: event.kind,
    startDate: start.date,
    startTime: start.time,
    endDate: end && end.date !== start.date ? end.date : "",
    endTime: end?.time ?? "",
  };
}

function fail(message: string): { ok: false; message: string } {
  return { ok: false, message };
}

const NAME_ERROR = `Ad 1 ile ${MAX_NAME_LENGTH} karakter arasında olmalı.`;
const ORDER_ERROR = "Bitiş, başlangıçtan önce olamaz.";

export function validateIteration(input: unknown): Validation<IterationInput> {
  const name = text(input, "name");
  const startsOn = text(input, "startsOn");
  const endsOn = text(input, "endsOn");
  if (name.length < 1 || name.length > MAX_NAME_LENGTH) return fail(NAME_ERROR);
  if (!isDate(startsOn) || !isDate(endsOn)) return fail("Başlangıç ve bitiş tarihini gg.aa.yyyy biçiminde eksiksiz girin.");
  if (endsOn < startsOn) return fail(ORDER_ERROR);
  return { ok: true, value: { name, startsOn, endsOn } };
}

export function validateSprint(input: unknown): Validation<SprintInput> {
  const iterationId = parseId(text(input, "iterationId"));
  if (iterationId === null) return fail("İterasyon seçin.");
  const base = validateIteration(input);
  return base.ok ? { ok: true, value: { ...base.value, iterationId } } : base;
}

export function isWithin(inner: DateRange, outer: DateRange): boolean {
  return inner.startsOn >= outer.startsOn && inner.endsOn <= outer.endsOn;
}

/** Sprint tarihleri iterasyonun içinde değilse hata metni, içindeyse null. */
export function sprintRangeError(sprint: DateRange, iteration: DateRange & { name: string }): string | null {
  if (isWithin(sprint, iteration)) return null;
  return `Sprint tarihleri iterasyonun içinde kalmalı: ${iteration.name} (${formatDate(iteration.startsOn)} – ${formatDate(iteration.endsOn)}).`;
}

/** İterasyonun yeni tarihleri dışında kalan sprint varsa adını veren hata metni, yoksa null. */
export function sprintOutsideError(range: DateRange, sprints: (DateRange & { name: string })[]): string | null {
  const outside = sprints.find((sprint) => !isWithin(sprint, range));
  if (!outside) return null;
  return `"${outside.name}" sprinti (${formatDate(outside.startsOn)} – ${formatDate(outside.endsOn)}) bu tarihlerin dışında kalıyor. Önce sprint tarihlerini değiştirin.`;
}

export function validateEvent(input: unknown): Validation<EventInput> {
  const title = text(input, "title");
  if (title.length < 1 || title.length > MAX_NAME_LENGTH) return fail(NAME_ERROR);
  const sprintId = parseId(text(input, "sprintId"));
  if (sprintId === null) return fail("Sprint seçin.");
  const kind = EVENT_KINDS.find((k) => k.value === text(input, "kind"))?.value;
  if (!kind) return fail("Tür seçin.");

  const startDate = text(input, "startDate");
  const startTime = text(input, "startTime");
  if (!isDate(startDate) || !isTime(startTime)) {
    return fail("Başlangıç tarihini (gg.aa.yyyy) ve saatini eksiksiz girin.");
  }
  const startsAt = istanbulToIso(startDate, startTime);

  const endDate = text(input, "endDate");
  const endTime = text(input, "endTime");
  if (!endDate && !endTime) return { ok: true, value: { title, kind, sprintId, startsAt, endsAt: null } };
  if (!endTime) return fail("Bitiş tarihi girildiyse bitiş saatini de girin.");
  if (!isTime(endTime) || (endDate && !isDate(endDate))) return fail("Bitiş tarihi ya da saati geçersiz.");
  const endsAt = istanbulToIso(endDate || startDate, endTime);
  if (endsAt < startsAt) return fail(ORDER_ERROR);
  return { ok: true, value: { title, kind, sprintId, startsAt, endsAt } };
}
