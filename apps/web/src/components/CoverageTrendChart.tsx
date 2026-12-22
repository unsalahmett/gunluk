"use client";

import { type PointerEvent, useEffect, useRef, useState } from "react";
import type { CoverageTrend } from "@/lib/coverage-trend";
import { type Point, smoothPath } from "@/lib/smooth-path";
import GlassSelect from "./GlassSelect";
import styles from "./CoverageTrendChart.module.css";

const percent = new Intl.NumberFormat("tr-TR", { style: "percent", maximumFractionDigits: 0 });
const dayShort = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", timeZone: "UTC" });
const dayLong = new Intl.DateTimeFormat("tr-TR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const fmtDay = (iso: string, f = dayShort) => f.format(new Date(`${iso}T00:00:00Z`));
const pct = (v: number | null) => (v === null ? "—" : percent.format(v));

/** Öne çıkan ekip sınırı: çizgiler kesiştiği için her renk çifti ayırt edilmeli; doğrulanmış palette bu üçtür. */
const MAX = 3;
const HEIGHT = 300;
const PAD = { top: 16, right: 168, bottom: 32, left: 44 };
const TICKS = [0, 0.25, 0.5, 0.75, 1];

/** Boş günlerde çizgi kesilir: ardışık dolu noktaları ayrı parçalara böler. */
function segments(values: (number | null)[], x: (i: number) => number, y: (v: number) => number): Point[][] {
  const out: Point[][] = [];
  let cur: Point[] = [];
  values.forEach((v, i) => {
    if (v === null) {
      if (cur.length) out.push(cur);
      cur = [];
    } else cur.push({ x: x(i), y: y(v) });
  });
  if (cur.length) out.push(cur);
  return out;
}

/** Son dolu değer ve indeksi (uç noktası ve etiketi için). */
function lastValue(values: (number | null)[]): { i: number; v: number } | null {
  for (let i = values.length - 1; i >= 0; i--) {
    const v = values[i];
    if (v !== null) return { i, v };
  }
  return null;
}

type Props = {
  trend: CoverageTrend;
  /** İlk açılışta öne çıkan ekipler (dönemin en yüksek oranlıları), en fazla 3. */
  initial: number[];
};

// Ekip karşılaştırma · günlük kapsama eğrisi. Öne çıkan en fazla 3 ekip kendi renginde (renk ekibe bağlıdır,
// sıraya değil: ekip çıkarılınca kalanların rengi değişmez), diğer ekipler ince gri bağlam çizgisi, program
// ortalaması kesikli referans çizgisi. Uçlarda ad + son değer yazılır (açık temada iki renk 3:1 altında kaldığı için
// etiket şart). Üzerine gelince dikey çizgi en yakın güne oturur, o günün değerleri kutuda listelenir.
export default function CoverageTrendChart({ trend, initial }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(900);
  const [slots, setSlots] = useState<Record<number, number>>(() =>
    Object.fromEntries(initial.slice(0, MAX).map((id, i) => [id, i])),
  );
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(320, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { days, series, average } = trend;
  const innerW = width - PAD.left - PAD.right;
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (days.length <= 1 ? innerW / 2 : (i / (days.length - 1)) * innerW);
  const y = (v: number) => PAD.top + (1 - v) * innerH;

  const highlighted = series
    .filter((s) => slots[s.squad_id] !== undefined)
    .sort((a, b) => slots[a.squad_id] - slots[b.squad_id]);
  const context = series.filter((s) => slots[s.squad_id] === undefined);

  // Uç etiketleri: son değerin hizasında; çakışırsa en az 18px aralıkla itilir, kayan etiket ince çizgiyle bağlanır.
  const labels = (() => {
    const items = [
      ...highlighted.map((s) => ({ key: `s${s.squad_id}`, name: s.squad_name, last: lastValue(s.values), slot: slots[s.squad_id] })),
      { key: "avg", name: "Ortalama", last: lastValue(average), slot: -1 },
    ]
      .filter((it) => it.last !== null)
      .map((it) => ({ ...it, y0: y(it.last!.v), y: y(it.last!.v) }))
      .sort((a, b) => a.y0 - b.y0);
    for (let i = 1; i < items.length; i++) items[i].y = Math.max(items[i].y, items[i - 1].y + 18);
    const over = items.length ? items[items.length - 1].y - (PAD.top + innerH) : 0;
    if (over > 0) for (const it of items) it.y -= over;
    for (let i = items.length - 2; i >= 0; i--) items[i].y = Math.min(items[i].y, items[i + 1].y - 18);
    return items;
  })();

  function add(id: number) {
    setSlots((cur) => {
      if (Object.keys(cur).length >= MAX) return cur;
      const used = new Set(Object.values(cur));
      const free = [0, 1, 2].find((n) => !used.has(n)) ?? 0;
      return { ...cur, [id]: free };
    });
  }

  function remove(id: number) {
    setSlots((cur) => {
      const next = { ...cur };
      delete next[id];
      return next;
    });
  }

  function onMove(e: PointerEvent<SVGRectElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - box.left;
    const i = days.length <= 1 ? 0 : Math.round((px / box.width) * (days.length - 1));
    setHover(Math.max(0, Math.min(days.length - 1, i)));
  }

  // X ekseni: gün sayısı arttıkça etiketler seyrelir (en az ~64px aralık).
  const step = Math.max(1, Math.ceil(days.length / Math.max(1, Math.floor(innerW / 64))));
  const free = series.filter((s) => slots[s.squad_id] === undefined);

  if (days.length === 0) {
    return (
      <section className={styles.card}>
        <header className={styles.head}>
          <h2>Günlük kapsama</h2>
        </header>
        <p className={styles.empty}>Bu dönemde henüz program günü yok.</p>
      </section>
    );
  }

  const tipLeft = hover === null ? 0 : x(hover);
  const tipRight = tipLeft > width - 260;

  return (
    <section className={styles.card} aria-labelledby="trend-title">
      <header className={styles.head}>
        <div>
          <h2 id="trend-title">Günlük kapsama</h2>
          <p>Her gün kayıt bırakan katılımcı / o gün ekipteki katılımcı</p>
        </div>
        <div className={styles.controls}>
          <ul className={styles.legend} aria-label="Öne çıkan ekipler">
            {highlighted.map((s) => (
              <li key={s.squad_id} data-slot={slots[s.squad_id]}>
                <i aria-hidden="true" />
                {s.squad_name}
                <button type="button" onClick={() => remove(s.squad_id)} aria-label={`${s.squad_name} öne çıkarmayı kaldır`}>
                  ×
                </button>
              </li>
            ))}
            <li data-avg>
              <i aria-hidden="true" />
              Ortalama
            </li>
            {context.length > 0 && (
              <li data-context>
                <i aria-hidden="true" />
                Diğer ekipler
              </li>
            )}
          </ul>
          {highlighted.length < MAX && free.length > 0 && (
            <div className={styles.add}>
              <GlassSelect
                key={highlighted.map((s) => s.squad_id).join(",")}
                bare
                label="Öne çıkarılacak ekip"
                value=""
                options={[
                  { value: "", label: "+ Ekip ekle" },
                  ...free.map((s) => ({ value: String(s.squad_id), label: s.squad_name })),
                ]}
                onChange={(v) => v && add(Number(v))}
              />
            </div>
          )}
        </div>
      </header>

      <div className={styles.plot} ref={wrap}>
        <svg
          width={width}
          height={HEIGHT}
          role="img"
          aria-label={`Günlük kapsama, ${fmtDay(days[0])} – ${fmtDay(days[days.length - 1])}. Öne çıkan: ${highlighted
            .map((s) => s.squad_name)
            .join(", ")}. Değerler aşağıdaki günlük tabloda.`}
        >
          {TICKS.map((t) => (
            <g key={t}>
              <line className={styles.grid} x1={PAD.left} x2={PAD.left + innerW} y1={y(t)} y2={y(t)} />
              <text className={styles.tick} x={PAD.left - 10} y={y(t)} dy="0.32em" textAnchor="end">
                {percent.format(t)}
              </text>
            </g>
          ))}
          {days.map((d, i) =>
            i % step === 0 || i === days.length - 1 ? (
              <text key={d} className={styles.tick} x={x(i)} y={HEIGHT - 8} textAnchor="middle">
                {fmtDay(d)}
              </text>
            ) : null,
          )}

          {/* Bağlam: öne çıkmayan ekipler, ince gri. */}
          {context.map((s) =>
            segments(s.values, x, y).map((seg, k) => (
              <path key={`${s.squad_id}-${k}`} className={styles.context} d={smoothPath(seg)} />
            )),
          )}

          {/* Referans: program ortalaması, kesikli; çizgilerin altında. */}
          {segments(average, x, y).map((seg, k) => (
            <path key={`avg-${k}`} className={styles.avg} d={smoothPath(seg)} />
          ))}

          {highlighted.map((s) => {
            const last = lastValue(s.values);
            return (
              <g key={s.squad_id} data-slot={slots[s.squad_id]} className={styles.series}>
                {segments(s.values, x, y).map((seg, k) => (
                  <path key={k} d={smoothPath(seg)} />
                ))}
                {/* Tek günlük parça çizgi olamaz: nokta olarak görünür. */}
                {segments(s.values, x, y)
                  .filter((seg) => seg.length === 1)
                  .map((seg, k) => (
                    <circle key={`p${k}`} cx={seg[0].x} cy={seg[0].y} r={4} />
                  ))}
                {last && <circle className={styles.end} cx={x(last.i)} cy={y(last.v)} r={4} />}
              </g>
            );
          })}

          {/* Uç etiketleri: renkli kısa çizgi anahtarı + ad + son değer (yazı her zaman metin renginde). */}
          {labels.map((l) => {
            const lx = x(l.last!.i) + 12;
            return (
              <g key={l.key} className={styles.label} data-slot={l.slot >= 0 ? l.slot : undefined} data-avg={l.slot < 0 || undefined}>
                {Math.abs(l.y - l.y0) > 2 && <path className={styles.leader} d={`M${x(l.last!.i) + 5},${l.y0} L${lx - 2},${l.y}`} />}
                <line x1={lx} x2={lx + 10} y1={l.y} y2={l.y} />
                <text x={lx + 16} y={l.y} dy="0.32em">
                  <tspan className={styles.labelValue}>{pct(l.last!.v)}</tspan>
                  <tspan dx="6">{l.name}</tspan>
                </text>
              </g>
            );
          })}

          {hover !== null && (
            <g className={styles.cross}>
              <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + innerH} />
              {highlighted.map((s) =>
                s.values[hover] === null ? null : (
                  <circle key={s.squad_id} data-slot={slots[s.squad_id]} cx={x(hover)} cy={y(s.values[hover]!)} r={5} />
                ),
              )}
            </g>
          )}

          <rect
            className={styles.hit}
            x={PAD.left}
            y={PAD.top}
            width={innerW}
            height={innerH}
            onPointerMove={onMove}
            onPointerLeave={() => setHover(null)}
          />
        </svg>

        {hover !== null && (
          <div
            className={styles.tip}
            style={tipRight ? { right: width - tipLeft + 14 } : { left: tipLeft + 14 }}
            role="status"
          >
            <p className={styles.tipDate}>{fmtDay(days[hover], dayLong)}</p>
            <ul>
              {highlighted.map((s) => (
                <li key={s.squad_id} data-slot={slots[s.squad_id]}>
                  <i aria-hidden="true" />
                  <span>{s.squad_name}</span>
                  <b>{pct(s.values[hover])}</b>
                </li>
              ))}
              <li data-avg>
                <i aria-hidden="true" />
                <span>Ortalama</span>
                <b>{pct(average[hover])}</b>
              </li>
            </ul>
          </div>
        )}
      </div>

      {/* Tablo görünümü: grafiğin bütün değerleri (renge ve fareye bağlı kalmadan okunur). */}
      <details className={styles.table}>
        <summary>Günlük değerleri tablo olarak gör</summary>
        <div className={styles.scroll} tabIndex={0} role="region" aria-label="Günlük kapsama tablosu">
          <table>
            <thead>
              <tr>
                <th scope="col">Ekip</th>
                {days.map((d) => (
                  <th key={d} scope="col">
                    {fmtDay(d)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...series, { squad_id: -1, squad_name: "Ortalama", values: average }].map((s) => (
                <tr key={s.squad_id} data-avg={s.squad_id === -1 || undefined}>
                  <th scope="row">{s.squad_name}</th>
                  {s.values.map((v, i) => (
                    <td key={days[i]}>{pct(v)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
