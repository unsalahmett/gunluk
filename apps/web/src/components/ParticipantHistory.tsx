import Link from "next/link";
import type { DateRange } from "@/lib/attendance-query";
import { groupByDay } from "@/lib/participant-history";
import { HISTORY_LIMIT, type ParticipantHistory as History } from "@/lib/participant-history-query";
import { bodyPreview, kindShortLabel } from "@/lib/record-format";
import Avatar from "./Avatar";
import styles from "./ParticipantHistory.module.css";

type Props = {
  name: string;
  range: DateRange;
  history: History;
  /** Paneli kapatan adres: filtreler korunur, yalnız katılımcı seçimi kalkar. */
  closeHref: string;
  /** Detayı açık kayıt (?entry); yoksa null. */
  selectedEntryId: string | null;
  /** Kaydın detayını açan adres: filtreler ve katılımcı korunur, ?entry=<kayıt id> eklenir. */
  entryHref: (entryId: string) => string;
};

// 20 · GNL-3.4-T3 · Katılımcı kayıt geçmişi (AC5): katılım tablosunda adına tıklanan katılımcının seçili
// aralıktaki kayıt günleri ve kayıtları.
// Kayda tıklanınca adres ?entry=<kayıt id> olur ve kayıt detay paneli (06 · GNL-3.1-T4, EntryDetailPanel) açılır.
export default function ParticipantHistory({ name, range, history, closeHref, selectedEntryId, entryHref }: Props) {
  const days = groupByDay(history.entries);

  return (
    <aside className={styles.panel} aria-labelledby="participant-history-title">
      <div className={styles.header}>
        <div className={styles.who}>
          <Avatar name={name} size={40} />
          <h2 id="participant-history-title" className={styles.title}>
            {name}
          </h2>
        </div>
        <Link href={closeHref} scroll={false} className={styles.close} aria-label={`${name} panelini kapat`}>
          Kapat
        </Link>
      </div>
      <p className={styles.summary}>
        {rangeLabel(range)} · {history.entries.length} kayıt, {days.length} gün
      </p>

      {history.truncated ? (
        <p className={styles.notice} role="status">
          İlk {HISTORY_LIMIT} kayıt gösteriliyor. Hepsini görmek için tarih aralığını daralt.
        </p>
      ) : null}

      {days.length === 0 ? (
        <p className={styles.empty}>Seçilen aralıkta kaydı yok.</p>
      ) : (
        <ol className={styles.days}>
          {days.map(({ day, entries }) => (
            <li key={day}>
              <h3 className={styles.day}>
                <time dateTime={day}>{formatDayHeading(day)}</time>
              </h3>
              <ul className={styles.entries}>
                {entries.map((entry) => (
                  <li key={entry.id} className={styles.entry}>
                    <Link
                      href={entryHref(entry.id)}
                      scroll={false}
                      className={entry.id === selectedEntryId ? `${styles.entryLink} ${styles.selected}` : styles.entryLink}
                      aria-current={entry.id === selectedEntryId ? "true" : undefined}
                    >
                      <div className={styles.meta}>
                        <span className={styles.kind}>{kindShortLabel(entry.kind)}</span>
                        <time dateTime={entry.created_at}>{formatTime(entry.created_at)}</time>
                        {entry.removed_at ? <span className={styles.removed}>Kaldırıldı</span> : null}
                      </div>
                      <p className={styles.body}>{bodyPreview(entry)}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </aside>
  );
}

const dayHeadingFormat = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "long",
  weekday: "long",
  timeZone: "UTC",
});

/** "2026-12-05" → "5 Aralık Cumartesi". Gün zaten İstanbul günü olduğu için UTC'de biçimlenir. */
function formatDayHeading(day: string): string {
  return dayHeadingFormat.format(new Date(`${day}T00:00:00Z`));
}

const timeFormat = new Intl.DateTimeFormat("tr-TR", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Istanbul",
});

/** Kaydın İstanbul saati: "14:05". */
function formatTime(timestamp: string): string {
  return timeFormat.format(new Date(timestamp));
}

const rangeDateFormat = new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeZone: "UTC" });

function rangeLabel(range: DateRange): string {
  const format = (day: string) => rangeDateFormat.format(new Date(`${day}T00:00:00Z`));
  if (range.from && range.to) return `${format(range.from)} – ${format(range.to)}`;
  if (range.from) return `${format(range.from)} sonrası`;
  if (range.to) return `${format(range.to)} öncesi`;
  return "Tüm program";
}
