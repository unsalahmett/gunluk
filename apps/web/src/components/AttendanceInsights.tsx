import type { CSSProperties } from "react";
import { type AttendanceGrid, formatDayLabel } from "@/lib/attendance-grid";
import { Donut } from "./OverviewCharts";
import { rowTotals } from "./AttendanceTable";
import { type Point, smoothPath } from "@/lib/smooth-path";
import styles from "./AttendanceInsights.module.css";

// Katılım ekranının grafik satırı: solda günlük doluluk sütunları, sağda katılımcıların doluluk dağılımı.
// Hepsi ekrandaki tablodan hesaplanır (ek sorgu yok); sunucuda çizilir, üzerine gelince açılan balonlar yalnız CSS.
type Props = {
  grid: AttendanceGrid;
};

const WEEKDAYS = ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"];

function weekday(day: string): string {
  return WEEKDAYS[new Date(`${day}T12:00:00Z`).getUTCDay()];
}

/** Her program günü için: o gün ekipte olan kişi ve kayıt bırakan kişi (kişi bazında, aynı kişi iki kez sayılmaz). */
function dailyRates(grid: AttendanceGrid): { day: string; done: number; members: number; rate: number }[] {
  return grid.days.map((day, i) => {
    const members = new Map<string, boolean>();
    for (const row of grid.rows) {
      const cell = row.cells[i];
      if (cell === null || cell === undefined) continue;
      members.set(row.userId, (members.get(row.userId) ?? false) || cell === true || cell === "removed");
    }
    const done = [...members.values()].filter(Boolean).length;
    return { day, done, members: members.size, rate: members.size === 0 ? 0 : done / members.size };
  });
}

/** Katılımcıları aralıktaki doluluklarına göre dört banda ayırır (kişi bazında, ekipte olmadığı günler sayılmaz). */
function spread(grid: AttendanceGrid): { high: number; mid: number; low: number; none: number } {
  const byUser = new Map<string, { done: number; possible: number }>();
  for (const r of grid.rows) {
    const t = rowTotals(r.cells);
    const acc = byUser.get(r.userId) ?? { done: 0, possible: 0 };
    byUser.set(r.userId, { done: acc.done + t.done, possible: acc.possible + t.possible });
  }
  const out = { high: 0, mid: 0, low: 0, none: 0 };
  for (const { done, possible } of byUser.values()) {
    if (possible === 0) continue;
    const rate = done / possible;
    if (done === 0) out.none++;
    else if (rate >= 0.8) out.high++;
    else if (rate >= 0.5) out.mid++;
    else out.low++;
  }
  return out;
}

type Day = ReturnType<typeof dailyRates>[number];

// Çizim alanı: SVG 1000×200 birimde çizilir ve kutuya yayılır (çizgi kalınlığı sabit kalır).
// Noktalar, değer etiketleri ve balonlar HTML'dir; yüzdeyle konumlanır, yazılar esnemez.
const VW = 1000;
const VH = 200;

/** Ölçek veriye göre: en düşük ve en yüksek değerin çevresinde, en az 20 puan aralık.
 *  Çizgiler 10'un katlarında (aralık genişse 20'nin), eksende hep yuvarlak yüzdeler yazar. */
function scale(rates: number[]): { lo: number; hi: number; ticks: number[] } {
  if (rates.length === 0) return { lo: 0, hi: 1, ticks: [1, 0.5, 0] };
  let lo = Math.max(0, Math.floor((Math.min(...rates) - 0.05) * 10) / 10);
  let hi = Math.min(1, Math.ceil((Math.max(...rates) + 0.05) * 10) / 10);
  if (hi - lo < 0.2) {
    if (hi + 0.1 <= 1) hi += 0.1;
    if (hi - lo < 0.2) lo = Math.max(0, lo - 0.1);
  }
  const step = hi - lo > 0.4 ? 0.2 : 0.1;
  lo = Math.max(0, Math.floor(lo / step + 1e-9) * step);
  hi = Math.min(1, Math.ceil(hi / step - 1e-9) * step);
  const ticks: number[] = [];
  for (let t = hi; t >= lo - 1e-9; t -= step) ticks.push(Math.round(t * 100) / 100);
  return { lo: Math.round(lo * 100) / 100, hi: Math.round(hi * 100) / 100, ticks };
}

/** Günlük katılım eğrisi: amber çizgi, altında yumuşak dolgu; ekipte kimsenin olmadığı günlerde çizgi kesilir. */
function DailyLine({ days, avg }: { days: Day[]; avg: number }) {
  const filled = days.filter((d) => d.members > 0);
  const { lo, hi, ticks } = scale(filled.map((d) => d.rate));
  const n = days.length;
  const xPct = (i: number) => ((i + 0.5) / n) * 100;
  const yPct = (v: number) => (1 - (v - lo) / (hi - lo)) * 100;
  const pt = (i: number, v: number): Point => ({ x: (xPct(i) / 100) * VW, y: (yPct(v) / 100) * VH });

  const segs: Point[][] = [];
  let cur: Point[] = [];
  days.forEach((d, i) => {
    if (d.members === 0) {
      if (cur.length) segs.push(cur);
      cur = [];
    } else cur.push(pt(i, d.rate));
  });
  if (cur.length) segs.push(cur);

  const showValues = n <= 14;
  const lastIdx = days.reduce((acc, d, i) => (d.members > 0 ? i : acc), -1);
  const avgIn = filled.length > 0 && avg >= lo && avg <= hi;

  return (
    <div className={styles.chart}>
      <div className={styles.axis} aria-hidden="true">
        {ticks.map((t) => (
          <span key={t} style={{ top: `${yPct(t)}%` }}>
            %{Math.round(t * 100)}
          </span>
        ))}
      </div>
      <div className={styles.plotWrap}>
        <div className={styles.plot}>
          {ticks.map((t, k) => (
            <i key={t} className={k === ticks.length - 1 ? `${styles.rule} ${styles.base}` : styles.rule} style={{ top: `${yPct(t)}%` }} />
          ))}
          <svg className={styles.svg} viewBox={`0 0 ${VW} ${VH}`} preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id="attendance-area" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.28" />
                <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
              </linearGradient>
            </defs>
            {segs.map((seg, k) =>
              seg.length > 1 ? (
                <g key={k}>
                  <path
                    className={styles.area}
                    d={`${smoothPath(seg)} L${seg[seg.length - 1].x},${VH} L${seg[0].x},${VH} Z`}
                    fill="url(#attendance-area)"
                  />
                  <path className={styles.line} d={smoothPath(seg)} />
                </g>
              ) : null,
            )}
          </svg>
          {avgIn ? (
            <div className={styles.avg} style={{ top: `${yPct(avg)}%` }} aria-hidden="true">
              <span>ort. %{Math.round(avg * 100)}</span>
            </div>
          ) : null}
          <ol className={styles.points}>
            {days.map((d, i) => {
              const pct = Math.round(d.rate * 100);
              const empty = d.members === 0;
              return (
                <li
                  key={d.day}
                  className={styles.point}
                  data-last={i === lastIdx || undefined}
                  data-empty={empty || undefined}
                  style={{ left: `${(i / n) * 100}%`, width: `${100 / n}%`, "--y": empty ? "100%" : `${yPct(d.rate)}%`, "--i": i } as CSSProperties}
                >
                  {empty ? null : (
                    <>
                      <i className={styles.guide} aria-hidden="true" />
                      <b className={styles.dot} aria-hidden="true" />
                      {showValues || i === lastIdx ? (
                        <span className={styles.value} aria-hidden="true">
                          %{pct}
                        </span>
                      ) : null}
                      <span className={styles.bubble} aria-hidden="true">
                        {formatDayLabel(d.day)} · %{pct} · {d.done}/{d.members} kişi
                      </span>
                    </>
                  )}
                  <span className="sr-only">
                    {formatDayLabel(d.day)}: {empty ? "ekipte kimse yok" : `%${pct}, ${d.done}/${d.members} kişi`}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
        <ol className={styles.labels} data-dense={n > 16 || undefined} aria-hidden="true">
          {days.map((d, i) => (
            <li key={d.day} data-last={i === lastIdx || undefined}>
              <small>{weekday(d.day)}</small>
              {Number(d.day.slice(8))}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

export default function AttendanceInsights({ grid }: Props) {
  const days = dailyRates(grid);
  const counted = days.filter((d) => d.members > 0);
  const avg = counted.length ? counted.reduce((a, d) => a + d.rate, 0) / counted.length : 0;
  const best = counted.reduce<(typeof days)[number] | null>((b, d) => (b === null || d.rate > b.rate ? d : b), null);
  const s = spread(grid);

  return (
    <div className={styles.grid}>
      <section className={styles.panel} style={{ "--i": 5 } as CSSProperties} aria-labelledby="attendance-daily-title">
        <header className={styles.head}>
          <div>
            <h2 id="attendance-daily-title">Günlük katılım</h2>
            <small>Gün içinde kayıt bırakan / ekipteki kişi</small>
          </div>
          <dl className={styles.facts}>
            <div>
              <dt>Ortalama</dt>
              <dd>%{Math.round(avg * 100)}</dd>
            </div>
            {best ? (
              <div>
                <dt>En iyi gün</dt>
                <dd>
                  {formatDayLabel(best.day)} · %{Math.round(best.rate * 100)}
                </dd>
              </div>
            ) : null}
          </dl>
        </header>

        <DailyLine days={days} avg={avg} />
      </section>

      <section className={styles.panel} style={{ "--i": 6 } as CSSProperties} aria-labelledby="attendance-spread-title">
        <header className={styles.head}>
          <div>
            <h2 id="attendance-spread-title">Katılımcı dağılımı</h2>
            <small>Aralıktaki doluluğa göre</small>
          </div>
        </header>
        <div className={styles.donut}>
          <Donut
            caption="kişi"
            slices={[
              { label: "%80 ve üstü", value: s.high, color: "var(--ok)" },
              { label: "%50–79", value: s.mid, color: "var(--accent)" },
              { label: "%1–49", value: s.low, color: "var(--st-open)" },
              { label: "Hiç yok", value: s.none, color: "var(--err)" },
            ]}
          />
        </div>
      </section>
    </div>
  );
}
