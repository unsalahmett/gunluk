import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import Ticker from "@/components/ui/Ticker";
import type { CoverageRow } from "@/lib/coverage-query";
import { coverageAverage } from "@/lib/coverage-summary";
import { attendanceHref, GOOD, LEVEL_LABEL, level, LOW, number, pointsDelta, ranked } from "./coverage-levels";
import styles from "./CoverageKpis.module.css";

type Range = { from: string | null; to: string | null };
type Tone = "amber" | "red" | "violet" | "blue";

/** Kart simgeleri (24x24 çizgi, currentColor); genel Icon setinde karşılığı olmayanlar burada. */
const GLYPHS = {
  gauge: "M4 17a8 8 0 1 1 16 0M12 17l4-5M4 17h2M18 17h2M12 9V7",
  down: "M4 6l6 6 4-4 6 6M20 10v4h-4",
  alert: "M12 4l9 16H3zM12 10v4M12 17v.5",
  people: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-3 3-5 6-5s6 2 6 5M16 5.5a3 3 0 0 1 0 5.5M18 15c2 .6 3 2.4 3 5",
} as const;

// Ekip karşılaştırma · özet kartları (Genel bakışla aynı dil: renkli simge kutusu, sayaçla sayan değer, altında
// kısa bağlam). Dört soru: program ortalaması nerede, en geride kim, kaç ekip dikkat istiyor, hacim ne kadar.
export default function CoverageKpis({ rows, range }: { rows: CoverageRow[]; range: Range }) {
  const rated = ranked(rows);
  const average = coverageAverage(rows);
  const bottom = rated.length > 1 ? rated[rated.length - 1] : null;
  const low = rated.filter((r) => r.coverage < LOW).length;
  const below = average === null ? 0 : rated.filter((r) => r.coverage < average).length;
  const member = rated.reduce((s, r) => s + r.member_days, 0);
  const entry = rated.reduce((s, r) => s + r.entry_days, 0);
  const avgLevel = average === null ? null : level(average);

  return (
    <div className={styles.kpis}>
      <Kpi i={1} glyph="gauge" tone="amber" label="Ortalama kapsama">
        <p className={styles.value}>
          {average === null ? (
            <strong>—</strong>
          ) : (
            <strong>
              %<Ticker value={Math.round(average * 100)} delay={260} />
            </strong>
          )}
          {avgLevel && (
            <span className={styles.pill} data-level={avgLevel}>
              {LEVEL_LABEL[avgLevel]}
            </span>
          )}
        </p>
        {/* Ortalama, eşik çentikleriyle (%40 ve %70) tek çubukta. */}
        <span className={styles.meter} aria-hidden="true">
          <i style={{ "--w": average ?? 0 } as CSSProperties} />
          <b style={{ "--at": LOW } as CSSProperties} />
          <b style={{ "--at": GOOD } as CSSProperties} />
        </span>
        <p className={styles.note}>Program genelinde kayıt bırakılan günlerin oranı</p>
      </Kpi>

      <Kpi i={2} glyph="down" tone="red" label="En düşük ekip">
        {bottom ? (
          <>
            <p className={styles.value}>
              <strong>
                %<Ticker value={Math.round(bottom.coverage * 100)} delay={330} />
              </strong>
              <span className={styles.name} title={bottom.squad_name}>
                {bottom.squad_name}
              </span>
            </p>
            <p className={styles.note}>
              {average !== null && <span className={styles.chip} data-sign="neg">{pointsDelta(bottom.coverage, average)}</span>}
              <Link href={attendanceHref(bottom.squad_id, range)} className={styles.more} aria-label={`${bottom.squad_name} katılım tablosu`}>
                Katılım
                <Arrow />
              </Link>
            </p>
          </>
        ) : (
          <p className={styles.value}>
            <strong>—</strong>
            <span>karşılaştırılacak ekip yok</span>
          </p>
        )}
      </Kpi>

      <Kpi i={3} glyph="alert" tone="violet" label="Dikkat isteyen">
        <p className={styles.value}>
          <strong>
            <Ticker value={low} delay={400} />
          </strong>
          <span>/ {rated.length} ekip</span>
        </p>
        <p className={styles.note}>
          {low > 0 ? (
            <span className={styles.chip} data-sign="neg">
              %{LOW * 100} altında
            </span>
          ) : (
            <span className={styles.chip} data-sign="pos">
              Hepsi %{LOW * 100} üstünde
            </span>
          )}
          {below > 0 && <span>{below} ekip ortalamanın altında</span>}
        </p>
      </Kpi>

      <Kpi i={4} glyph="people" tone="blue" label="Katılımcı-gün">
        <p className={styles.value}>
          <strong>
            <Ticker value={member} delay={470} />
          </strong>
          <span>gün</span>
        </p>
        <p className={styles.note}>
          <span>
            <b>{number.format(entry)}</b> gün kayıt bırakıldı · {rated.length} ekip
          </span>
        </p>
      </Kpi>
    </div>
  );
}

function Kpi({
  i,
  glyph,
  tone,
  label,
  children,
}: {
  i: number;
  glyph: keyof typeof GLYPHS;
  tone: Tone;
  label: string;
  children: ReactNode;
}) {
  return (
    <section className={styles.kpi} data-tone={tone} style={{ "--i": i } as CSSProperties}>
      <header className={styles.head}>
        <span className={styles.tile}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={GLYPHS[glyph]} />
          </svg>
        </span>
        <h2>{label}</h2>
      </header>
      {children}
    </section>
  );
}

function Arrow() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3 8h10M9 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
    </svg>
  );
}
