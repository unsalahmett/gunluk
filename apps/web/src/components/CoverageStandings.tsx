import Link from "next/link";
import type { CSSProperties } from "react";
import type { CoverageRow } from "@/lib/coverage-query";
import { coverageAverage } from "@/lib/coverage-summary";
import { attendanceHref, GOOD, level, LEVEL_LABEL, type Level, LOW, percent, pointsDelta, ranked } from "./coverage-levels";
import styles from "./CoverageStandings.module.css";

type Range = { from: string | null; to: string | null };

/** Kürsü sırası: ikinci solda, birinci ortada (en yüksek basamak), üçüncü sağda. */
const PODIUM_ORDER = [1, 0, 2];

/** Dağılımda iki nokta bu kadar yüzde puanından yakınsa üst üste dizilir. */
const NEAR = 0.035;

// Ekip karşılaştırma · dönemin ilk üçü (kürsü) ve bütün ekiplerin 0–100 ölçeğindeki dağılımı. Tablonun özeti;
// ayrıntı ve süzme aşağıdaki sıralama tablosunda. Oranı olmayan (üyesiz) ekipler burada yer almaz.
export default function CoverageStandings({ rows, range }: { rows: CoverageRow[]; range: Range }) {
  const rated = ranked(rows);
  const average = coverageAverage(rows);
  if (rated.length === 0) return null;

  // Liste sırası (ekran okuyucu) birinciden üçüncüye; kürsü dizilişi CSS order ile.
  const top = rated.slice(0, 3);

  // Dağılım noktaları: küçükten büyüğe; yakın olanlar bir üst sıraya çıkar (basit yığma).
  const lanes: number[] = [];
  const dots = rated
    .toReversed()
    .map((r) => {
      let lane = lanes.findIndex((x) => r.coverage - x >= NEAR);
      if (lane === -1) lane = lanes.length;
      lanes[lane] = r.coverage;
      return { ...r, lane, lv: level(r.coverage) };
    });
  const bands: { key: Level; label: string; count: number }[] = [
    { key: "good", label: `${LEVEL_LABEL.good} · %${GOOD * 100}+`, count: dots.filter((d) => d.lv === "good").length },
    { key: "mid", label: `${LEVEL_LABEL.mid} · %${LOW * 100}–${GOOD * 100}`, count: dots.filter((d) => d.lv === "mid").length },
    { key: "low", label: `${LEVEL_LABEL.low} · %${LOW * 100} altı`, count: dots.filter((d) => d.lv === "low").length },
  ];

  return (
    <div className={styles.row}>
      <section className={styles.card} style={{ "--i": 5 } as CSSProperties} aria-labelledby="podium-title">
        <header className={styles.head}>
          <h2 id="podium-title">Dönemin ilk üçü</h2>
          <small>{rated.length} ekip arasında</small>
        </header>
        <ol className={styles.podium} data-count={top.length}>
          {top.map((r, i) => {
            const place = i + 1;
            return (
              <li key={r.squad_id} data-place={place} style={{ order: PODIUM_ORDER.indexOf(place - 1) }}>
                <div className={styles.who}>
                  <span className={styles.medal}>
                    <span className="sr-only">Sıra </span>
                    {place}
                  </span>
                  <Link href={attendanceHref(r.squad_id, range)} className={styles.team} title={`${r.squad_name} katılım tablosu`}>
                    {r.squad_name}
                  </Link>
                  <strong className={styles.rate}>{percent.format(r.coverage)}</strong>
                  {average !== null && (
                    <span className={styles.delta} data-sign={r.coverage >= average ? "pos" : "neg"}>
                      {pointsDelta(r.coverage, average)}
                    </span>
                  )}
                </div>
                {/* Basamak yüksekliği oranla orantılı: kürsü aynı zamanda küçük bir sütun grafiği. */}
                <span className={styles.step} style={{ "--w": r.coverage } as CSSProperties} aria-hidden="true" />
              </li>
            );
          })}
        </ol>
      </section>

      <section className={styles.card} style={{ "--i": 6 } as CSSProperties} aria-labelledby="spread-title">
        <header className={styles.head}>
          <h2 id="spread-title">Oran dağılımı</h2>
          <small>Her nokta bir ekip</small>
        </header>
        <p className="sr-only">
          {bands.map((b) => `${b.label}: ${b.count} ekip`).join(", ")}
          {average !== null && `. Ortalama ${percent.format(average)}.`}
        </p>
        <div className={styles.strip} style={{ "--lanes": Math.max(1, lanes.length) } as CSSProperties} aria-hidden="true">
          {/* Eşik bölgeleri: düşük / orta / iyi, çok hafif zemin. */}
          <span className={styles.zone} data-level="low" style={{ "--a": 0, "--b": LOW } as CSSProperties} />
          <span className={styles.zone} data-level="mid" style={{ "--a": LOW, "--b": GOOD } as CSSProperties} />
          <span className={styles.zone} data-level="good" style={{ "--a": GOOD, "--b": 1 } as CSSProperties} />
          {average !== null && (
            <span className={styles.avg} style={{ "--x": average } as CSSProperties}>
              <em>Ort. {percent.format(average)}</em>
            </span>
          )}
          {dots.map((d, k) => (
            <span
              key={d.squad_id}
              className={styles.dot}
              data-level={d.lv}
              data-name={`${d.squad_name} · ${percent.format(d.coverage)}`}
              style={{ "--x": d.coverage, "--lane": d.lane, "--k": k } as CSSProperties}
            />
          ))}
        </div>
        <div className={styles.axis} aria-hidden="true">
          {[0, 0.25, 0.5, 0.75, 1].map((t) => (
            <span key={t} style={{ "--x": t } as CSSProperties}>
              {percent.format(t)}
            </span>
          ))}
        </div>
        <ul className={styles.bands}>
          {bands.map((b) => (
            <li key={b.key} data-level={b.key}>
              <b>{b.count}</b>
              <span>{b.label}</span>
              <i aria-hidden="true" style={{ "--w": b.count / rated.length } as CSSProperties} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
