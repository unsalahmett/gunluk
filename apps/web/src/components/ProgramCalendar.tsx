"use client";

import Link from "next/link";
import {
  createEvent,
  createIteration,
  createSprint,
  updateEvent,
  updateIteration,
  updateSprint,
} from "@/app/(panel)/program-calendar/actions";
import {
  type CalendarEvent,
  EVENT_KINDS,
  eventKindLabel,
  eventToValues,
  type EventValues,
  formatDate,
  formatEventTime,
  type Iteration,
  type IterationValues,
  MAX_NAME_LENGTH,
  type Sprint,
  type SprintValues,
} from "@/lib/program-calendar";
import CalendarSection from "./CalendarSection";
import DateField from "./DateField";
import GlassSelect, { type GlassOption } from "./GlassSelect";
import styles from "./ProgramCalendar.module.css";

// GNL-8.5-T1 · Program takvimi sekmeleri: her birinin alanları ve liste satırı.
// Silme düğmesi yoktur (katılım kaydı olan etkinlik için veritabanı koruması ayrıca geliyor).

export type CalendarTab = "iterations" | "sprints" | "events";

type Props = { tab: CalendarTab; iterations: Iteration[]; sprints: Sprint[]; events: CalendarEvent[] };

const BLANK_ITERATION: IterationValues = { name: "", startsOn: "", endsOn: "" };
const BLANK_SPRINT: SprintValues = { ...BLANK_ITERATION, iterationId: "" };
const BLANK_EVENT: EventValues = {
  title: "",
  sprintId: "",
  kind: "",
  startDate: "",
  startTime: "",
  endDate: "",
  endTime: "",
};

export default function ProgramCalendar({ tab, iterations, sprints, events }: Props) {
  const iterationNames = new Map(iterations.map((i) => [i.id, i.name]));

  if (tab === "iterations") {
    return (
      <CalendarSection<Iteration, IterationValues>
        noun="İterasyon"
        listTitle="İterasyonlar"
        emptyText="Henüz iterasyon yok."
        items={iterations}
        blank={BLANK_ITERATION}
        getId={(i) => i.id}
        getName={(i) => i.name}
        renderSummary={(i) => <Summary title={i.name} details={[range(i)]} />}
        toValues={(i) => ({ name: i.name, startsOn: i.startsOn, endsOn: i.endsOn })}
        renderFields={(values, set) => <RangeFields values={values} set={set} />}
        onCreate={createIteration}
        onUpdate={updateIteration}
      />
    );
  }

  if (tab === "sprints") {
    const iterationOptions = [
      { value: "", label: "İterasyon seçin" },
      ...iterations.map((i) => ({ value: String(i.id), label: `${i.name} (${range(i)})` })),
    ];
    return (
      <CalendarSection<Sprint, SprintValues>
        noun="Sprint"
        listTitle="Sprintler"
        emptyText="Henüz sprint yok."
        blockedText={iterations.length === 0 ? "Sprint eklemek için önce bir iterasyon ekleyin." : undefined}
        items={sprints}
        blank={BLANK_SPRINT}
        getId={(s) => s.id}
        getName={(s) => s.name}
        renderSummary={(s) => <Summary title={s.name} details={[iterationNames.get(s.iterationId) ?? "—", range(s)]} />}
        toValues={(s) => ({
          iterationId: String(s.iterationId),
          name: s.name,
          startsOn: s.startsOn,
          endsOn: s.endsOn,
        })}
        renderFields={(values, set) => (
          <>
            <SelectField
              label="İterasyon"
              options={iterationOptions}
              value={values.iterationId}
              onChange={(iterationId) => set({ iterationId })}
            />
            <RangeFields values={values} set={set} />
          </>
        )}
        onCreate={createSprint}
        onUpdate={updateSprint}
      />
    );
  }

  const sprintNames = new Map(
    sprints.map((s) => [s.id, `${iterationNames.get(s.iterationId) ?? "—"} · ${s.name}`]),
  );
  const sprintOptions = [
    { value: "", label: "Sprint seçin" },
    ...sprints.map((s) => ({ value: String(s.id), label: sprintNames.get(s.id) ?? s.name })),
  ];
  const kindOptions = [{ value: "", label: "Tür seçin" }, ...EVENT_KINDS];

  return (
    <CalendarSection<CalendarEvent, EventValues>
      noun="Etkinlik"
      listTitle="Etkinlikler"
      emptyText="Henüz etkinlik yok."
      blockedText={sprints.length === 0 ? "Etkinlik eklemek için önce bir sprint ekleyin." : undefined}
      items={events}
      blank={BLANK_EVENT}
      getId={(e) => e.id}
      getName={(e) => e.title}
      renderSummary={(e) => (
        <Summary
          title={e.title}
          details={[
            eventKindLabel(e.kind),
            formatEventTime(e.startsAt, e.endsAt),
            (e.sprintId !== null && sprintNames.get(e.sprintId)) || "Sprint yok",
          ]}
        />
      )}
      // /event-attendance sayfası (QR ve konum / "yer" düzenleme) PR #195 ile geliyor; o birleşmeden bağlantı 404 verir.
      renderExtra={(e) => (
        <Link href={`/event-attendance?event=${e.id}`} prefetch={false} aria-label={`${e.title}: QR ve konum`}>
          QR ve konum
        </Link>
      )}
      toValues={eventToValues}
      renderFields={(values, set) => (
        <>
          <NameField value={values.title} onChange={(title) => set({ title })} />
          <SelectField
            label="Sprint"
            options={sprintOptions}
            value={values.sprintId}
            onChange={(sprintId) => set({ sprintId })}
          />
          <SelectField label="Tür" options={kindOptions} value={values.kind} onChange={(kind) => set({ kind })} />
          {values.kind === "program_gunu" && (
            <p className={styles.hint}>
              Program günleri mobil takvimde etkinlik olarak görünmez; gün sayacı ve kayıt hatırlatması için kullanılır.
            </p>
          )}
          <div className={styles.group}>
            <DateInput label="Başlangıç tarihi" value={values.startDate} onChange={(startDate) => set({ startDate })} />
            <TimeInput
              label="Başlangıç saati"
              value={values.startTime}
              required
              onChange={(startTime) => set({ startTime })}
            />
          </div>
          <div className={styles.group}>
            <DateInput
              label="Bitiş tarihi (isteğe bağlı)"
              value={values.endDate}
              onChange={(endDate) => set({ endDate })}
            />
            <TimeInput label="Bitiş saati (isteğe bağlı)" value={values.endTime} onChange={(endTime) => set({ endTime })} />
          </div>
          <p className={styles.hint}>
            Tarihleri gg.aa.yyyy biçiminde eksiksiz yazın. Saatler İstanbul saatidir. Bitiş tarihi boşsa başlangıç günü
            sayılır.
          </p>
        </>
      )}
      onCreate={createEvent}
      onUpdate={updateEvent}
    />
  );
}

function range(item: { startsOn: string; endsOn: string }): string {
  return `${formatDate(item.startsOn)} – ${formatDate(item.endsOn)}`;
}

function Summary({ title, details }: { title: string; details: string[] }) {
  return (
    <>
      <strong>{title}</strong>
      <span className={styles.details}>{details.join(" · ")}</span>
    </>
  );
}

function RangeFields({ values, set }: { values: IterationValues; set: (patch: Partial<IterationValues>) => void }) {
  return (
    <>
      <NameField value={values.name} onChange={(name) => set({ name })} />
      <DateInput label="Başlangıç tarihi" value={values.startsOn} onChange={(startsOn) => set({ startsOn })} />
      <DateInput label="Bitiş tarihi" value={values.endsOn} onChange={(endsOn) => set({ endsOn })} />
      <p className={styles.hint}>Tarihleri gg.aa.yyyy biçiminde eksiksiz yazın.</p>
    </>
  );
}

function NameField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <label className={`${styles.field} ${styles.wide}`}>
      <span>Ad</span>
      <input type="text" value={value} maxLength={MAX_NAME_LENGTH} required onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

function DateInput({ label, value, onChange }: { label: string; value: string; onChange: (iso: string) => void }) {
  return (
    <label className={styles.field}>
      <span>{label}</span>
      <DateField label={label} value={value} onChange={onChange} />
    </label>
  );
}

function TimeInput(props: { label: string; value: string; required?: boolean; onChange: (value: string) => void }) {
  return (
    <label className={styles.field}>
      <span>{props.label}</span>
      <input type="time" value={props.value} required={props.required} onChange={(e) => props.onChange(e.target.value)} />
    </label>
  );
}

// GlassSelect düğmeli bir liste: <label> içine konursa seçim tıklaması listeyi yeniden açar.
function SelectField(props: {
  label: string;
  options: GlassOption[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className={`${styles.field} ${styles.select}`}>
      <span aria-hidden="true">{props.label}</span>
      <GlassSelect label={props.label} options={props.options} value={props.value} onChange={props.onChange} />
    </div>
  );
}
