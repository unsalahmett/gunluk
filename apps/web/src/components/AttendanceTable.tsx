import Link from "next/link";
import type { CSSProperties } from "react";
import { type AttendanceCell, type AttendanceGrid, type AttendanceGridRow, formatDayLabel } from "@/lib/attendance-grid";
import { squadColor } from "@/lib/squad-color";
import Avatar from "./Avatar";
import styles from "./AttendanceTable.module.css";

// Katılım tablosu (GNL-3.4 AC2, AC3): satırlarda katılımcı, sütunlarda program günleri; satırlar ekip başlıklarıyla
// gruplanır (ekip adı her satırda tekrar etmez). Kabarcık matrisi: kayıt var: büyük dolu daire; kayıt yok: küçük boş
// halka; o gün ekipte değil: minik nokta. 04 · GNL-8.2-T2: girdi ama kaydı yayından kaldırıldı: çapraz çizgili işaret (girdi sayılır, ayrı görünür).
// Satıra tıklanınca kayıt geçmişi paneli açılır (GNL-3.4 AC5); seçili katılımcının satırı işaretlenir.
type Props = {
  grid: AttendanceGrid;
  /** Paneli açık olan katılımcı; yoksa null. */
  selectedUserId: string | null;
  /** Katılımcının geçmiş panelini açan adres (filtreler korunur). */
  participantHref: (userId: string) => string;
};

// Son 7 program gününde 4 ya da daha fazla gün kayıt bırakan katılımcının adının yanında "4+" etiketi.
// Yayından kaldırılan kayıt da girdi sayılır ("removed"); veri tablodaki sütunlardan hesaplanır, ek sorgu yok.
export const FIRE_WINDOW = 7;
export const FIRE_MIN_DAYS = 4;

export function onFire(cells: AttendanceCell[]): boolean {
  return cells.slice(-FIRE_WINDOW).filter((c) => c === true || c === "removed").length >= FIRE_MIN_DAYS;
}

/** Kişinin ekipte olduğu günler ve kayıt bıraktığı günler. "O gün ekipte değil" paydaya girmez. */
export function rowTotals(cells: AttendanceCell[]): { done: number; possible: number } {
  const possible = cells.filter((c) => c !== null).length;
  const done = cells.filter((c) => c === true || c === "removed").length;
  return { done, possible };
}

/** Hücre bilgi kartındaki durum yazısı (AttendanceCell → metin). */
const STATUS_TEXT: Record<string, string> = {
  true: "Kayıt var",
  false: "Kayıt yok",
  removed: "Girdi, kaldırıldı",
  null: "Ekipte değil",
};

const WEEKDAYS = ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"];

function weekday(day: string): string {
  return WEEKDAYS[new Date(`${day}T12:00:00Z`).getUTCDay()];
}

/** Ardışık aynı ekip satırlarını tek grupta toplar (sorgu ekibe göre sıralı döner). */
function groupBySquad(rows: AttendanceGridRow[]): { squad: string; rows: AttendanceGridRow[] }[] {
  const groups: { squad: string; rows: AttendanceGridRow[] }[] = [];
  for (const row of rows) {
    const last = groups[groups.length - 1];
    if (last && last.squad === row.squadName) last.rows.push(row);
    else groups.push({ squad: row.squadName, rows: [row] });
  }
  return groups;
}

function percent(done: number, possible: number): number {
  return possible === 0 ? 0 : Math.round((done / possible) * 100);
}

export default function AttendanceTable({ grid, selectedUserId, participantHref }: Props) {
  const groups = groupBySquad(grid.rows);
  const colCount = grid.days.length + 2;
  let n = 0;

  return (
    <div className={styles.scroll}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col" className={styles.person}>
              Katılımcı
            </th>
            {grid.days.map((day) => (
              <th scope="col" key={day} className={styles.day}>
                <small>{weekday(day)}</small>
                <time dateTime={day}>{formatDayLabel(day)}</time>
              </th>
            ))}
            <th scope="col" className={styles.totalCol}>
              Toplam
            </th>
          </tr>
        </thead>
        {groups.map((group) => {
          const sum = group.rows.reduce(
            (acc, r) => {
              const t = rowTotals(r.cells);
              return { done: acc.done + t.done, possible: acc.possible + t.possible };
            },
            { done: 0, possible: 0 },
          );
          return (
            <tbody key={group.squad} style={{ "--squad": squadColor(group.squad) } as CSSProperties}>
              <tr className={styles.group}>
                <th scope="colgroup" colSpan={colCount}>
                  <div className={styles.groupInner}>
                    <span className={styles.groupName}>{group.squad}</span>
                    <span className={styles.groupCount}>{group.rows.length} kişi</span>
                    <span className={styles.groupMeter} aria-hidden="true">
                      <i style={{ width: `${percent(sum.done, sum.possible)}%` }} />
                    </span>
                    <span className={styles.groupRate}>%{percent(sum.done, sum.possible)} doluluk</span>
                  </div>
                </th>
              </tr>
              {group.rows.map((row) => {
                const selected = row.userId === selectedUserId;
                const fire = onFire(row.cells);
                const t = rowTotals(row.cells);
                return (
                  <tr
                    key={row.key}
                    className={selected ? `${styles.row} ${styles.selected}` : styles.row}
                    style={{ "--n": Math.min(n++, 20) } as CSSProperties}
                  >
                    <th scope="row" className={styles.person}>
                      <Link
                        href={participantHref(row.userId)}
                        scroll={false}
                        className={styles.rowLink}
                        aria-current={selected ? "true" : undefined}
                      >
                        <Avatar name={row.name} size={28} />
                        <span className={styles.name}>{row.name}</span>
                      </Link>
                      {fire ? (
                        <span
                          className={styles.fire}
                          title={`Son ${FIRE_WINDOW} program gününde ${FIRE_MIN_DAYS}+ gün kayıt`}
                          aria-label={`Son ${FIRE_WINDOW} program gününde ${FIRE_MIN_DAYS} ya da daha fazla gün kayıt`}
                        >
                          {FIRE_MIN_DAYS}+
                        </span>
                      ) : null}
                    </th>
                    {row.cells.map((cell, i) => (
                      <td
                        key={grid.days[i]}
                        className={styles.cell}
                        data-tip={`${weekday(grid.days[i])} ${formatDayLabel(grid.days[i])} · ${STATUS_TEXT[String(cell)]}`}
                        style={{ "--i": i } as CSSProperties}
                      >
                        <Mark value={cell} day={grid.days[i]} />
                      </td>
                    ))}
                    <td className={styles.total}>
                      <span className={styles.totalInner}>
                        <Ring value={percent(t.done, t.possible)} />
                        <span className={styles.totalText}>
                          <b>%{percent(t.done, t.possible)}</b>
                          <small>
                            {t.done}/{t.possible} gün
                          </small>
                        </span>
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          );
        })}
      </table>
    </div>
  );
}

/** Toplam sütunundaki küçük halka: doluluk oranı kadar ekip renginde dolar (oran yanında yazılı). */
function Ring({ value }: { value: number }) {
  const r = 9;
  const circ = 2 * Math.PI * r;
  return (
    <svg className={styles.ring} width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
      <circle cx="13" cy="13" r={r} className={styles.ringTrack} />
      {value > 0 ? (
        <circle
          cx="13"
          cy="13"
          r={r}
          className={styles.ringBar}
          style={{ strokeDasharray: `${(value / 100) * circ} ${circ}` }}
        />
      ) : null}
    </svg>
  );
}

function Mark({ value, day }: { value: AttendanceCell; day: string }) {
  if (value === null) {
    return <span className={styles.none} role="img" aria-label={`${formatDayLabel(day)}: ekipte değil`} />;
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
