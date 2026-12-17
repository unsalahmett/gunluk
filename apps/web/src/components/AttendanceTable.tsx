import Link from "next/link";
import { type AttendanceCell, type AttendanceGrid, formatDayLabel } from "@/lib/attendance-grid";
import styles from "./AttendanceTable.module.css";

// Katılım tablosu (GNL-3.4 AC2, AC3): satırlarda katılımcı ve ekip, sütunlarda program günleri.
// Kayıt var: dolu işaret; kayıt yok: boş işaret; o gün ekipte değil: işaretsiz.
// 04 · GNL-8.2-T2: girdi ama kaydı yayından kaldırıldı: çapraz çizgili işaret (girdi sayılır, ayrı görünür).
// Katılımcı adına tıklanınca kayıt geçmişi paneli açılır (GNL-3.4 AC5); seçili katılımcının satırları işaretlenir.
type Props = {
  grid: AttendanceGrid;
  /** Paneli açık olan katılımcı; yoksa null. */
  selectedUserId: string | null;
  /** Katılımcının geçmiş panelini açan adres (filtreler korunur). */
  participantHref: (userId: string) => string;
};

// Son 7 program gününde 4 ya da daha fazla gün kayıt bırakan katılımcının adı yanan çerçeveyle işaretlenir.
// Yayından kaldırılan kayıt da girdi sayılır ("removed"); veri tablodaki sütunlardan hesaplanır, ek sorgu yok.
const FIRE_WINDOW = 7;
const FIRE_MIN_DAYS = 4;

function onFire(cells: AttendanceCell[]): boolean {
  return cells.slice(-FIRE_WINDOW).filter((c) => c === true || c === "removed").length >= FIRE_MIN_DAYS;
}

export default function AttendanceTable({ grid, selectedUserId, participantHref }: Props) {
  return (
    <div className={styles.scroll}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col" className={styles.person}>
              Katılımcı
            </th>
            <th scope="col">Ekip</th>
            {grid.days.map((day) => (
              <th scope="col" key={day} className={styles.day}>
                <time dateTime={day}>{formatDayLabel(day)}</time>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grid.rows.map((row) => (
            <tr key={row.key} className={row.userId === selectedUserId ? styles.selected : undefined}>
              <th scope="row" className={styles.person}>
                <Link
                  href={participantHref(row.userId)}
                  scroll={false}
                  aria-current={row.userId === selectedUserId ? "true" : undefined}
                >
                  <span
                    className={onFire(row.cells) ? styles.fire : undefined}
                    title={onFire(row.cells) ? `Son ${FIRE_WINDOW} program gününde ${FIRE_MIN_DAYS}+ gün kayıt` : undefined}
                  >
                    {row.name}
                  </span>
                </Link>
              </th>
              <td>{row.squadName}</td>
              {row.cells.map((cell, i) => (
                <td key={grid.days[i]} className={styles.cell}>
                  <Mark value={cell} day={grid.days[i]} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Mark({ value, day }: { value: AttendanceCell; day: string }) {
  if (value === null) {
    return <span className={styles.none} aria-label={`${formatDayLabel(day)}: ekipte değil`} />;
  }
  if (value === "removed") {
    return (
      <span
        className={styles.removed}
        role="img"
        aria-label={`${formatDayLabel(day)}: kayıt var, yayından kaldırıldı`}
        title="Girdi, kaldırıldı"
      />
    );
  }
  return (
    <span
      className={value ? styles.filled : styles.empty}
      role="img"
      aria-label={`${formatDayLabel(day)}: ${value ? "kayıt var" : "kayıt yok"}`}
    />
  );
}
