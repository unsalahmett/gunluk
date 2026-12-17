import styles from "./OverviewCharts.module.css";

/** Günlük sütun grafiği; son sütun vurgulanır. Etiketler gün numarasıdır. */
export function BarChart({ values, labels }: { values: readonly number[]; labels: readonly string[] }) {
  const max = Math.max(...values);
  return (
    <div className={styles.bars} role="img" aria-label={`Son ${values.length} günün günlük kayıt sayıları`}>
      {values.map((v, i) => (
        <div key={labels[i]} className={styles.col}>
          <div className={styles.barTrack}>
            <div className={i === values.length - 1 ? styles.barNow : styles.bar} style={{ height: `${(v / max) * 100}%` }} title={`${labels[i]}: ${v}`} />
          </div>
          <span>{labels[i]}</span>
        </div>
      ))}
    </div>
  );
}

export type Slice = { label: string; value: number; color: string };

/** Halka grafik ve yanında değer listesi; ortada toplam. */
export function Donut({ slices, caption }: { slices: Slice[]; caption: string }) {
  const total = slices.reduce((a, s) => a + s.value, 0);
  let acc = 0;
  const stops = slices
    .map((s) => {
      const from = (acc / (total || 1)) * 360;
      acc += s.value;
      return `${s.color} ${from}deg ${(acc / (total || 1)) * 360}deg`;
    })
    .join(", ");
  return (
    <div className={styles.donutWrap}>
      <div className={styles.donut} style={{ background: total ? `conic-gradient(${stops})` : "var(--line)" }} role="img" aria-label={`${caption}: toplam ${total}`}>
        <div>
          <strong>{total}</strong>
          <small>{caption}</small>
        </div>
      </div>
      <ul className={styles.legend}>
        {slices.map((s) => (
          <li key={s.label}>
            <i style={{ background: s.color }} aria-hidden="true" />
            <span>{s.label}</span>
            <b>{s.value}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Yüzde çubukları (ekip kayıt oranı). */
export function RateBars({ rows }: { rows: { label: string; rate: number | null }[] }) {
  return (
    <ul className={styles.rates}>
      {rows.map((r) => (
        <li key={r.label}>
          <div>
            <span>{r.label}</span>
            <b>{r.rate === null ? "Üye yok" : `%${Math.round(r.rate * 100)}`}</b>
          </div>
          <div className={styles.rail} role="presentation">
            <div style={{ width: `${Math.round((r.rate ?? 0) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
