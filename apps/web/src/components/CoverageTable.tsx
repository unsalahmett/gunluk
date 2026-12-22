"use client";

import Link from "next/link";
import { type CSSProperties, useState } from "react";
import type { CoverageRow } from "@/lib/coverage-query";
import { coverageAverage } from "@/lib/coverage-summary";
import styles from "./CoverageTable.module.css";

const percent = new Intl.NumberFormat("tr-TR", { style: "percent", maximumFractionDigits: 1 });
const number = new Intl.NumberFormat("tr-TR");

/** Oran eşikleri: %70 ve üstü iyi, %40 altı düşük (dikkat ister); arası orta. */
const GOOD = 0.7;
const LOW = 0.4;
type Level = "good" | "mid" | "low";
const level = (rate: number): Level => (rate >= GOOD ? "good" : rate < LOW ? "low" : "mid");
const LEVEL_LABEL: Record<Level, string> = { good: "İyi", mid: "Orta", low: "Düşük" };

type Rated = CoverageRow & { coverage: number };
type View = "all" | "below" | "low";
type SortKey = "coverage" | "name" | "entry" | "member";

type Props = {
  rows: CoverageRow[];
  /** Seçili dönemin günleri; satırdaki "Katılım" bağlantısı katılım tablosunu aynı dönemle açar. */
  range: { from: string | null; to: string | null };
};

// 26 · GNL-3.5-T2 · Seçilen ekiplerin kapsama oranları yan yana (AC3).
// Oran: kayıt bırakılan katılımcı-günü / toplam katılımcı-program günü (GNL-3.5-T1, AC1).
// Kullanım: görünüm sekmeleri (Tümü / Ortalamanın
// altı / Dikkat isteyen) → sütun başlığına basınca sıralama → satırdan o ekibin katılım tablosuna geçiş.
// Süzme ve sıralama tarayıcıda yapılır (veri zaten sayfada); dönem ve ekip seçimi adreste durur.
export default function CoverageTable({ rows, range }: Props) {
  const [view, setView] = useState<View>("all");
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "coverage", desc: true });

  const rated = rows.filter((r): r is Rated => r.coverage !== null);
  const noMembers = rows.filter((r) => r.coverage === null);
  const average = coverageAverage(rows);
  const below = rated.filter((r) => average !== null && r.coverage < average);
  const low = rated.filter((r) => r.coverage < LOW);

  const visible = (view === "low" ? low : view === "below" ? below : rated).toSorted((a, b) => {
    const dir = sort.desc ? -1 : 1;
    const d =
      sort.key === "name"
        ? a.squad_name.localeCompare(b.squad_name, "tr")
        : sort.key === "entry"
          ? a.entry_days - b.entry_days
          : sort.key === "member"
            ? a.member_days - b.member_days
            : a.coverage - b.coverage;
    return d * dir || a.squad_name.localeCompare(b.squad_name, "tr");
  });

  function sortBy(key: SortKey) {
    // Aynı başlığa yeniden basınca yön döner; yeni başlıkta sayılar büyükten, ad A'dan başlar.
    setSort((s) => (s.key === key ? { key, desc: !s.desc } : { key, desc: key !== "name" }));
  }

  function attendanceHref(squadId: number) {
    const p = new URLSearchParams({ squad: String(squadId) });
    if (range.from) p.set("from", range.from);
    if (range.to) p.set("to", range.to);
    return `/attendance?${p.toString()}`;
  }

  const views: { key: View; label: string; count: number }[] = [
    { key: "all", label: "Tümü", count: rated.length },
    { key: "below", label: "Ortalamanın altı", count: below.length },
    { key: "low", label: "Dikkat isteyen", count: low.length },
  ];

  function th(k: SortKey, children: string, num = false) {
    const active = sort.key === k;
    return (
      <th
        key={k}
        scope="col"
        className={num ? styles.num : undefined}
        aria-sort={active ? (sort.desc ? "descending" : "ascending") : "none"}
      >
        <button type="button" className={styles.sort} data-active={active || undefined} onClick={() => sortBy(k)}>
          {children}
          <span aria-hidden="true">{active ? (sort.desc ? "↓" : "↑") : "↕"}</span>
        </button>
      </th>
    );
  }

  return (
    <section className={styles.board}>
        <header className={styles.boardHead}>
          <nav className={styles.views} aria-label="Görünüm">
            {views.map((v) => (
              <button
                key={v.key}
                type="button"
                aria-pressed={view === v.key}
                onClick={() => setView(v.key)}
                disabled={v.count === 0 && v.key !== "all"}
              >
                {v.label}
                <span>{v.count}</span>
              </button>
            ))}
          </nav>
          <ul className={styles.legend} aria-label="Renkler">
            <li data-level="good">%{GOOD * 100}+</li>
            <li data-level="mid">
              %{LOW * 100}–{GOOD * 100}
            </li>
            <li data-level="low">%{LOW * 100} altı</li>
            {average !== null && <li data-avg>Ortalama</li>}
          </ul>
        </header>

        {/* Dar ekranda tablo sayfayı taşırmaz, kendi kutusunda yatay kaydırılır; kutu klavyeyle de kaydırılabilir. */}
        <div className={styles.scroll} role="region" aria-label="Ekip karşılaştırma tablosu" tabIndex={0}>
          <table className={styles.table} style={{ "--avg": average ?? 0 } as CSSProperties}>
            <thead>
              <tr>
                <th scope="col" className={styles.rank}>
                  #
                </th>
                {th("name", "Ekip")}
                {th("coverage", "Kapsama oranı")}
                {th("entry", "Kayıtlı gün", true)}
                {th("member", "Katılımcı-gün", true)}
                <th scope="col">
                  <span className="sr-only">İşlem</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row, i) => {
                const lv = level(row.coverage);
                return (
                  <tr key={row.squad_id} data-level={lv} style={{ "--r": i } as CSSProperties}>
                    <td className={styles.rank}>{i + 1}</td>
                    <th scope="row">
                      <span className={styles.name}>
                        {row.squad_name}
                      </span>
                    </th>
                    <td className={styles.rateCell}>
                      <span className={styles.rate}>
                        <b>{percent.format(row.coverage)}</b>
                        <span className={styles.track} aria-hidden="true">
                          <span className={styles.fill} style={{ "--w": row.coverage } as CSSProperties} />
                          {average !== null && <span className={styles.avg} />}
                        </span>
                        <span className="sr-only">{LEVEL_LABEL[lv]}</span>
                      </span>
                    </td>
                    <td className={styles.num}>{number.format(row.entry_days)}</td>
                    <td className={styles.num}>{number.format(row.member_days)}</td>
                    <td className={styles.go}>
                      <Link href={attendanceHref(row.squad_id)} aria-label={`${row.squad_name} katılım tablosu`}>
                        Katılım
                        <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
                          <path
                            d="M3 8h10M9 4l4 4-4 4"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="square"
                          />
                        </svg>
                      </Link>
                    </td>
                  </tr>
                );
              })}
              {view === "all" && noMembers.length > 0 && (
                <tr className={styles.none}>
                  <td className={styles.rank}>–</td>
                  <td colSpan={5}>
                    <span className={styles.noneLabel}>Üyesi yok · oran hesaplanmaz</span>
                    {noMembers.map((r) => r.squad_name).join(", ")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
    </section>
  );
}
