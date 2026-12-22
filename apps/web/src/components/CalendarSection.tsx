"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import styles from "./ProgramCalendar.module.css";
import { useSettingsAction } from "./use-settings-action";
import type { CalendarResult } from "@/app/(panel)/program-calendar/actions";

// GNL-8.5-T1 · Program takvimi sekmelerinin ortak düzeni: ekleme formu, liste ve satırda düzenleme.

type Fields<V> = (values: V, set: (patch: Partial<V>) => void) => ReactNode;

type FormProps<V> = {
  title: string;
  initial: V;
  submitLabel: string;
  renderFields: Fields<V>;
  onSave: (values: V) => Promise<CalendarResult>;
  /** Verilirse düzenleme formudur: başarıda kapanır ve "Vazgeç" gösterilir. Verilmezse form temizlenir. */
  onClose?: () => void;
};

function CalendarForm<V>({ title, initial, submitLabel, renderFields, onSave, onClose }: FormProps<V>) {
  const [values, setValues] = useState(initial);
  const [dateError, setDateError] = useState(false);
  const { pending, error, run } = useSettingsAction();
  const headingId = useId();

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Hata olursa girilenler formda kalır.
    run(
      () => onSave(values),
      () => (onClose ? onClose() : setValues(initial)),
    );
  }

  // Yarım yazılmış tarih alanında Enter eski değeri göndermesin.
  function onKeyDown(event: React.KeyboardEvent<HTMLFormElement>) {
    if (event.key !== "Enter" || !(event.target instanceof HTMLInputElement)) return;
    const { inputMode, value } = event.target;
    const partial = inputMode === "numeric" && value.length > 0 && value.length < 10;
    setDateError(partial);
    if (partial) event.preventDefault();
  }

  const message = dateError ? "Tarihi gg.aa.yyyy biçiminde eksiksiz yazın." : error;

  return (
    <form className={styles.form} onSubmit={submit} onKeyDown={onKeyDown} aria-labelledby={headingId}>
      <h2 id={headingId} className={styles.formTitle}>
        {title}
      </h2>
      <fieldset className={styles.fields} disabled={pending}>
        {renderFields(values, (patch) => {
          setDateError(false);
          setValues((current) => ({ ...current, ...patch }));
        })}
      </fieldset>
      <div className={styles.actions}>
        <button type="submit" disabled={pending}>
          {pending ? "Kaydediliyor…" : submitLabel}
        </button>
        {onClose && (
          <button type="button" className={styles.secondary} disabled={pending} onClick={onClose}>
            Vazgeç
          </button>
        )}
      </div>
      {message && (
        <p role="alert" className={styles.error}>
          {message}
        </p>
      )}
    </form>
  );
}

type RowProps<V> = {
  name: string;
  summary: ReactNode;
  extra?: ReactNode;
  editTitle: string;
  toValues: () => V;
  renderFields: Fields<V>;
  onSave: (values: V) => Promise<CalendarResult>;
};

function CalendarRow<V>({ name, summary, extra, editTitle, toValues, renderFields, onSave }: RowProps<V>) {
  const [editing, setEditing] = useState(false);
  const editButton = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);

  // cacheComponents sayfayı gizleyip durumunu saklar; geri dönüldüğünde eski değerli form açık kalmasın.
  useLayoutEffect(() => () => setEditing(false), []);

  useEffect(() => {
    if (!editing && returnFocus.current) {
      returnFocus.current = false;
      editButton.current?.focus();
    }
  }, [editing]);

  if (editing) {
    return (
      <li className={`${styles.row} ${styles.editing}`}>
        <CalendarForm
          title={editTitle}
          initial={toValues()}
          submitLabel="Kaydet"
          renderFields={renderFields}
          onSave={onSave}
          onClose={() => {
            returnFocus.current = true;
            setEditing(false);
          }}
        />
      </li>
    );
  }

  return (
    <li className={styles.row}>
      <div className={styles.summary}>{summary}</div>
      <div className={styles.actions}>
        {extra}
        <button
          ref={editButton}
          type="button"
          className={styles.secondary}
          aria-label={`${name}: düzenle`}
          onClick={() => setEditing(true)}
        >
          Düzenle
        </button>
      </div>
    </li>
  );
}

type SectionProps<T, V> = {
  /** "İterasyon", "Sprint", "Etkinlik" */
  noun: string;
  listTitle: string;
  emptyText: string;
  /** Verilirse ekleme formu yerine bu metin gösterilir (önce eklenmesi gereken kayıt yok). */
  blockedText?: string;
  items: T[];
  blank: V;
  getId: (item: T) => number;
  getName: (item: T) => string;
  renderSummary: (item: T) => ReactNode;
  renderExtra?: (item: T) => ReactNode;
  toValues: (item: T) => V;
  renderFields: Fields<V>;
  onCreate: (values: V) => Promise<CalendarResult>;
  onUpdate: (id: number, values: V) => Promise<CalendarResult>;
};

export default function CalendarSection<T, V>(props: SectionProps<T, V>) {
  const { noun, items } = props;
  const listHeadingId = useId();

  return (
    <>
      <div className={`${styles.card} ${styles.addCard}`}>
        {props.blockedText ? (
          <p className={styles.empty}>{props.blockedText}</p>
        ) : (
          <CalendarForm
            title={`${noun} ekle`}
            initial={props.blank}
            submitLabel="Ekle"
            renderFields={props.renderFields}
            onSave={props.onCreate}
          />
        )}
      </div>
      <section className={styles.card} aria-labelledby={listHeadingId}>
        <h2 id={listHeadingId} className={styles.formTitle}>
          {props.listTitle}
        </h2>
        {items.length === 0 ? (
          <p className={styles.empty}>{props.emptyText}</p>
        ) : (
          <ul className={styles.list}>
            {items.map((item) => (
              <CalendarRow
                key={props.getId(item)}
                name={props.getName(item)}
                summary={props.renderSummary(item)}
                extra={props.renderExtra?.(item)}
                editTitle={`${noun} düzenle`}
                toValues={() => props.toValues(item)}
                renderFields={props.renderFields}
                onSave={(values) => props.onUpdate(props.getId(item), values)}
              />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
