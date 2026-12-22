import type { CSSProperties } from "react";
import { squadColor } from "@/lib/squad-color";
import styles from "./OverviewCharts.module.css";

// Genel bakış grafikleri. Renkler tasarım kurallarındaki tokenlardan (globals.css) gelir; gradyan yoktur.
// Hepsi sunucuda çizilir; üzerine gelince açılan değer balonları yalnız CSS'tir.

/** Eksen için yuvarlak bir üst sınır (ör. 41 → 50). */
function niceMax(max: number): number {
  if (max <= 0) return 1;
  const step = 10 ** Math.floor(Math.log10(max));
  return Math.ceil(max / step) * step;
}

/** Günlük sütun grafiği; son sütun (bugün) amber ve değer balonu açık. Etiketler gün numarasıdır. */
export function BarChart({ values, labels }: { values: readonly number[]; labels: readonly string[] }) {
  const top = niceMax(Math.max(...values));
  const ticks = [top, top / 2, 0];
  return (
    <div className={styles.barChart} role="img" aria-label={`Son ${values.length} günün günlük kayıt sayıları`}>
      <div className={styles.axis} aria-hidden="true">
        {ticks.map((t) => (
          <span key={t}>{t}</span>
        ))}
      </div>
      <div className={styles.plot}>
        <div className={styles.grid} aria-hidden="true">
          {ticks.map((t) => (
            <i key={t} />
          ))}
        </div>
        <div className={styles.bars}>
          {values.map((v, i) => {
            const now = i === values.length - 1;
            return (
              <div key={labels[i]} className={now ? `${styles.col} ${styles.now}` : styles.col}>
                <div className={styles.barTrack}>
                  <div className={styles.bar} style={{ height: `${(v / top) * 100}%`, animationDelay: `${420 + i * 40}ms` }}>
                    <b className={styles.bubble}>{v}</b>
                  </div>
                </div>
                <span>{labels[i]}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export type Slice = { label: string; value: number; color: string; color2?: string };

/** Talep durumu radyal çubukları: her durum bir halka. Halkaların hepsi alttan başlar, saat yönünde payı kadar
 *  uzanır (en büyük durum 270°). Toplam ortadaki boşlukta, lejant sağ alttaki boş çeyrekte her halkanın hizasında
 *  durur; halka ile satırı aynı çizgide okunur. Halkaya ya da satıra gelince diğerleri söner. */
export function Donut({ slices, caption }: { slices: Slice[]; caption: string }) {
  const total = slices.reduce((a, s) => a + s.value, 0);
  const max = Math.max(1, ...slices.map((s) => s.value));
  const C = 100;
  const W = 15;
  const STEP = 19;
  const OUT = 92;
  const SWEEP = 1.5 * Math.PI;
  const pt = (a: number, r: number) => `${(C + r * Math.sin(a)).toFixed(2)},${(C - r * Math.cos(a)).toFixed(2)}`;
  const arc = (r: number, sweep: number) =>
    `M${pt(Math.PI, r)}A${r},${r} 0 ${sweep > Math.PI ? 1 : 0} 1 ${pt(Math.PI + sweep, r)}`;
  const share = (v: number) => (total ? `%${Math.round((v / total) * 100)}` : "–");
  const inner = OUT - (slices.length - 1) * STEP - W / 2;

  return (
    <div className={styles.radial} role="img" aria-label={`${caption}: toplam ${total}. ${slices.map((s) => `${s.label} ${s.value}`).join(", ")}`}>
      <svg viewBox="0 0 262 200" aria-hidden="true">
        {slices.map((s, k) => {
          const r = OUT - k * STEP;
          const sweep = (s.value / max) * SWEEP;
          return (
            <g key={s.label} data-k={k} className={styles.radialRing}>
              <path d={arc(r, SWEEP)} className={styles.radialTrack} style={{ strokeWidth: W }} />
              {sweep > 0 && (
                <path
                  d={arc(r, sweep)}
                  pathLength={1}
                  className={styles.radialBar}
                  style={{ stroke: s.color, strokeWidth: W, animationDelay: `${120 + k * 110}ms` } as CSSProperties}
                />
              )}
              <g className={styles.radialRow} transform={`translate(0 ${r})`}>
                <rect x={C + 4} y={C - 1} width="10" height="2" style={{ fill: s.color }} />
                <text x={C + 20} y={C} className={styles.radialName}>
                  {s.label}
                </text>
                <text x={C + 126} y={C} className={styles.radialValue}>
                  {s.value}
                </text>
                <text x={C + 160} y={C} className={styles.radialShare}>
                  {share(s.value)}
                </text>
              </g>
            </g>
          );
        })}
        <circle cx={C} cy={C} r={inner - 8} className={styles.radialHole} />
        <text x={C} y={C - 3} className={styles.radialTotal}>
          {total}
        </text>
        <text x={C} y={C + 13} className={styles.radialCaption}>
          {caption.toLocaleUpperCase("tr")}
        </text>
      </svg>
    </div>
  );
}

const pct = (rate: number | null) => (rate === null ? "Üye yok" : `%${Math.round(rate * 100)}`);

/** Ekip kayıt oranı: iç içe halkalar (her squad bir halka, kendi renginde) + yanında liste. Beşten çok ekipte çubuklar. */
export function RateBars({ rows }: { rows: { label: string; rate: number | null }[] }) {
  if (rows.length > 5) {
    return (
      <ul className={styles.rates}>
        {rows.map((r) => (
          <li key={r.label}>
            <div>
              <span>{r.label}</span>
              <b>{pct(r.rate)}</b>
            </div>
            <div className={styles.rail} role="presentation">
              <div style={{ width: `${Math.round((r.rate ?? 0) * 100)}%`, background: squadColor(r.label) }} />
            </div>
          </li>
        ))}
      </ul>
    );
  }

  const stroke = 10;
  const step = 14;
  const outer = 88;
  const rated = rows.filter((r) => r.rate !== null);
  const avg = rated.length ? rated.reduce((a, r) => a + (r.rate ?? 0), 0) / rated.length : null;
  return (
    <div className={styles.ringsWrap}>
      <div className={styles.rings} role="img" aria-label={`Ekip kayıt oranı: ${rows.map((r) => `${r.label} ${pct(r.rate)}`).join(", ")}`}>
        <svg viewBox="-6 -6 212 212" aria-hidden="true">
          {rows.map((r, i) => {
            const rad = outer - i * step;
            const circ = 2 * Math.PI * rad;
            const len = Math.min(Math.max(r.rate ?? 0, 0), 1) * circ;
            return (
              <g key={r.label}>
                <circle cx="100" cy="100" r={rad} strokeWidth={stroke} className={styles.ringTrack} />
                {len > 0 && (
                  <circle
                    cx="100"
                    cy="100"
                    r={rad}
                    strokeWidth={stroke}
                    className={styles.ring}
                    style={{ stroke: squadColor(r.label), strokeDasharray: `${len} ${circ}`, animationDelay: `${i * 110}ms` } as CSSProperties}
                  />
                )}
              </g>
            );
          })}
        </svg>
        {avg !== null && (
          <div className={styles.ringsCenter}>
            <strong>%{Math.round(avg * 100)}</strong>
            <small>ortalama</small>
          </div>
        )}
      </div>
      <ul className={styles.legend}>
        {rows.map((r) => (
          <li key={r.label}>
            <i style={{ background: squadColor(r.label) }} aria-hidden="true" />
            <span>{r.label}</span>
            <b>{pct(r.rate)}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}
