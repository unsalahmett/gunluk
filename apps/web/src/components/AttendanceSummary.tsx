import type { CSSProperties, ReactNode } from "react";
import { type AttendanceGrid, formatDayLabel } from "@/lib/attendance-grid";
import { FIRE_MIN_DAYS, FIRE_WINDOW, onFire, rowTotals } from "./AttendanceTable";
import Icon, { type IconName } from "./Icon";
import Ticker from "./ui/Ticker";
import styles from "./AttendanceSummary.module.css";

// Katılım özeti: tablonun üstünde dört özet kartı (Genel bakış kartlarıyla aynı dil: renkli ikon kutusu, kademeli
// sayan sayı, kısa alt bilgi). Hepsi ekrandaki tablodan hesaplanır; ek sorgu yok.
type Props = {
  grid: AttendanceGrid;
};

type Tone = "amber" | "violet" | "blue" | "green";

/** Kişi bazında (aynı kişi iki ekipte olabilir) belirli bir günün durumu: ekipteyse kaydı var mı. */
function dayStatus(grid: AttendanceGrid, dayIndex: number): { done: number; members: number } {
  const members = new Map<string, boolean>();
  for (const row of grid.rows) {
    const cell = row.cells[dayIndex];
    if (cell === null || cell === undefined) continue;
    const done = cell === true || cell === "removed";
    members.set(row.userId, (members.get(row.userId) ?? false) || done);
  }
  let done = 0;
  for (const value of members.values()) if (value) done++;
  return { done, members: members.size };
}

export default function AttendanceSummary({ grid }: Props) {
  const people = new Set(grid.rows.map((r) => r.userId));
  const squads = new Set(grid.rows.map((r) => r.squadName));

  // Doluluk: kayıt bırakılan gün / ekipte olunan gün ("ekipte değil" sayılmaz).
  const totals = grid.rows.reduce(
    (acc, r) => {
      const t = rowTotals(r.cells);
      return { done: acc.done + t.done, possible: acc.possible + t.possible };
    },
    { done: 0, possible: 0 },
  );
  const fillRate = totals.possible === 0 ? 0 : Math.round((totals.done / totals.possible) * 100);

  // Son program günü ve bir önceki günle fark.
  const lastIndex = grid.days.length - 1;
  const last = lastIndex >= 0 ? dayStatus(grid, lastIndex) : { done: 0, members: 0 };
  const prev = lastIndex >= 1 ? dayStatus(grid, lastIndex - 1) : null;
  const diff = prev ? last.done - prev.done : null;

  // Düzenli yazanlar (son 7 günde 4+) ve aralıkta hiç kayıt bırakmayanlar (kişi bazında).
  const fire = new Set(grid.rows.filter((r) => onFire(r.cells)).map((r) => r.userId));
  const doneByUser = new Map<string, number>();
  for (const r of grid.rows) {
    const t = rowTotals(r.cells);
    if (t.possible === 0) continue;
    doneByUser.set(r.userId, (doneByUser.get(r.userId) ?? 0) + t.done);
  }
  const silent = [...doneByUser.values()].filter((d) => d === 0).length;

  const rateTone = fillRate >= 75 ? "ok" : fillRate >= 50 ? "mid" : "low";

  return (
    <div className={styles.kpis}>
      <Kpi i={1} icon="attendance" tone="blue" label="Katılımcı">
        <p className={styles.value}>
          <strong>
            <Ticker value={people.size} delay={260} />
          </strong>
          <span>kişi</span>
        </p>
        <p className={styles.foot}>
          <span className={styles.chip}>{squads.size} ekip</span>
          <span>{grid.days.length} program günü</span>
        </p>
      </Kpi>

      <Kpi i={2} icon="compare" tone="green" label="Doluluk">
        <p className={styles.value}>
          <strong>
            %<Ticker value={fillRate} delay={330} />
          </strong>
          <span>
            {totals.done}/{totals.possible} gün
          </span>
        </p>
        <div
          className={styles.meter}
          data-level={rateTone}
          role="meter"
          aria-label="Doluluk"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={fillRate}
          aria-valuetext={`%${fillRate}`}
        >
          <i style={{ "--w": fillRate / 100 } as CSSProperties} />
        </div>
      </Kpi>

      <Kpi i={3} icon="records" tone="amber" label="Son gün kayıt bırakan">
        <p className={styles.value}>
          <strong>
            <Ticker value={last.done} delay={400} />
          </strong>
          <span>/{last.members}</span>
        </p>
        <p className={styles.foot}>
          {diff === null ? null : diff === 0 ? (
            <span className={styles.chip}>Önceki günle aynı</span>
          ) : (
            <span className={diff > 0 ? `${styles.chip} ${styles.up}` : `${styles.chip} ${styles.down}`}>
              {diff > 0 ? "▲" : "▼"} {Math.abs(diff)} kişi
            </span>
          )}
          {lastIndex >= 0 ? <time dateTime={grid.days[lastIndex]}>{formatDayLabel(grid.days[lastIndex])}</time> : null}
        </p>
      </Kpi>

      <Kpi i={4} icon="calendar" tone="violet" label={`Düzenli yazan (${FIRE_MIN_DAYS}+)`}>
        <p className={styles.value}>
          <strong>
            <Ticker value={fire.size} delay={470} />
          </strong>
          <span>kişi</span>
        </p>
        <p className={styles.foot}>
          {silent > 0 ? (
            <span className={`${styles.chip} ${styles.warn}`}>{silent} kişi hiç yazmadı</span>
          ) : (
            <span className={`${styles.chip} ${styles.up}`}>Herkes yazdı</span>
          )}
          <span className={styles.hint}>Son {FIRE_WINDOW} gün</span>
        </p>
      </Kpi>
    </div>
  );
}

function Kpi({ i, icon, tone, label, children }: { i: number; icon: IconName; tone: Tone; label: string; children: ReactNode }) {
  return (
    <section className={styles.kpi} style={{ "--i": i } as CSSProperties}>
      <header className={styles.head}>
        <span className={styles.tile} data-tone={tone}>
          <Icon name={icon} size={18} />
        </span>
        <h2>{label}</h2>
      </header>
      {children}
    </section>
  );
}
