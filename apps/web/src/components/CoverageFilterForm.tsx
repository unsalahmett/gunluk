"use client";

import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState, useTransition } from "react";
import type { CoverageFilters } from "@/lib/coverage-filters";
import type { FilterOption } from "@/lib/filter-options";
import DateField from "./DateField";
import bar from "./AttendanceFilters.module.css";
import styles from "./CoverageFilterForm.module.css";

type Props = {
  filters: CoverageFilters;
  squads: FilterOption[];
  /** Gösterilen dönemin günleri (sprint seçiliyse sprintin başı ve sonu). */
  range: { from: string | null; to: string | null };
  /** true: adreste dönem yok, varsayılan dönem (açık sprint) gösteriliyor. */
  isDefaultPeriod: boolean;
  /** İstanbul bugünü (YYYY-MM-DD); hazır aralıklar buna göre hesaplanır. */
  today: string;
  /** Çubuğun sonundaki özet bölümleri (her biri FilterStat). */
  aside?: ReactNode;
};

type Preset = "sprint" | "thisWeek" | "lastWeek" | "custom";

const PRESETS: { value: Preset; label: string }[] = [
  { value: "sprint", label: "Açık sprint" },
  { value: "thisWeek", label: "Bu hafta" },
  { value: "lastWeek", label: "Geçen hafta" },
  { value: "custom", label: "Özel" },
];

const DAY = 86_400_000;
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Haftanın pazartesi–cuma aralığı (program günleri hafta içi); offset -1 geçen hafta. Katılım filtresiyle aynı. */
function weekRange(today: string, offset: number): { from: string; to: string } {
  const t = Date.parse(`${today}T00:00:00Z`);
  const monday = t - ((new Date(t).getUTCDay() + 6) % 7) * DAY + offset * 7 * DAY;
  return { from: iso(monday), to: iso(monday + 4 * DAY) };
}

const SHORT = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", timeZone: "UTC" });
const short = (d: string) => SHORT.format(new Date(`${d}T00:00:00Z`));

// 26 · GNL-3.5-T2 · Dönem (AC2) ve ekip seçimi (birden çok, AC3). Katılım filtresiyle AYNI çubuk ve aynı dönem
// seçimi (AttendanceFilters.module.css): hazır aralıklar (açık sprint, bu hafta, geçen hafta), "Özel" seçilince
// tarih alanları açılır. Seçim anında uygulanır: adres güncellenir (?sprint=&from=&to=&squad=), oranlar sunucuda
// yeniden okunur, sayfa yenilenmez. Açık sprint = adreste dönem yok (coverage-filters.ts varsayılanı).
export default function CoverageFilterForm({ filters, squads, range, isDefaultPeriod, today, aside }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const { squadIds } = filters;
  const from = range.from ?? "";
  const to = range.to ?? "";
  const thisWeek = weekRange(today, 0);
  const lastWeek = weekRange(today, -1);
  const same = (r: { from: string; to: string }) => r.from === from && r.to === to;
  const matched: Preset = isDefaultPeriod ? "sprint" : same(thisWeek) ? "thisWeek" : same(lastWeek) ? "lastWeek" : "custom";
  // "Özel" adres değişmeden de açılabilsin (alanlar o anki aralıkla dolu gelir).
  const [customOpen, setCustomOpen] = useState(false);
  const preset: Preset = customOpen ? "custom" : matched;

  /** period null: açık sprint (adreste dönem yok). */
  function apply(period: { from: string; to: string } | null, ids: number[] | null = squadIds) {
    const params = new URLSearchParams();
    if (period) {
      // Boş sprint: dönem tarih aralığıdır (coverage-filters.ts).
      params.set("sprint", "");
      if (period.from) params.set("from", period.from);
      if (period.to) params.set("to", period.to);
    }
    ids?.forEach((id) => params.append("squad", String(id)));
    const query = params.toString();
    startTransition(() => router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false }));
  }

  function choose(p: Preset) {
    if (p === "custom") {
      setCustomOpen(true);
      return;
    }
    setCustomOpen(false);
    apply(p === "sprint" ? null : p === "thisWeek" ? thisWeek : lastWeek);
  }

  const keepPeriod = isDefaultPeriod && preset !== "custom" ? null : { from, to };

  return (
    <form className={`${bar.bar} ${styles.bar}`} aria-busy={pending} onSubmit={(e) => e.preventDefault()}>
      <div className={bar.seg} role="group" aria-labelledby="coverage-period-label">
        <span id="coverage-period-label" className={bar.label}>
          Dönem
        </span>
        <div className={bar.toggle} role="radiogroup" aria-label="Hazır aralık">
          {PRESETS.map((p) => (
            <button key={p.value} type="button" role="radio" aria-checked={preset === p.value} onClick={() => choose(p.value)}>
              {p.label}
            </button>
          ))}
        </div>
        {preset === "custom" ? (
          <div className={bar.range}>
            <DateField bare label="Başlangıç" value={from} onChange={(f) => apply({ from: f, to })} />
            <span aria-hidden="true">→</span>
            <DateField bare label="Bitiş" value={to} onChange={(t) => apply({ from, to: t })} />
          </div>
        ) : from && to ? (
          <span className={bar.dates}>
            {short(from)} – {short(to)}
          </span>
        ) : null}
      </div>

      <div className={`${bar.seg} ${styles.squads}`}>
        <span className={bar.label} aria-hidden="true">
          Ekipler
        </span>
        <SquadPicker squads={squads} selected={squadIds} onChange={(ids) => apply(keepPeriod, ids)} />
      </div>

      {aside}
    </form>
  );
}

/** Ekip çoklu seçimi: düğme seçimi özetler, açılır panelde işaret kutuları. Her işaret hemen uygulanır. */
function SquadPicker({
  squads,
  selected,
  onChange,
}: {
  squads: FilterOption[];
  selected: number[] | null;
  onChange: (ids: number[] | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const ids = selected ?? [];

  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false);
    }
    function esc(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  function toggle(id: number) {
    const next = ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
    onChange(next.length > 0 ? next : null);
  }

  const summary =
    ids.length === 0
      ? "Tüm ekipler"
      : ids.length === 1
        ? (squads.find((s) => s.id === ids[0])?.name ?? "1 ekip")
        : `${ids.length} ekip seçili`;

  return (
    <div className={styles.picker} ref={root}>
      <button
        type="button"
        className={styles.pickerButton}
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((o) => !o)}
      >
        <span>{summary}</span>
        {ids.length > 0 && <b className={styles.count}>{ids.length}</b>}
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square" />
        </svg>
      </button>
      {open && (
        <div className={styles.panel} role="group" aria-label="Ekipler">
          <button type="button" className={styles.all} aria-pressed={ids.length === 0} onClick={() => onChange(null)}>
            Tüm ekipler
          </button>
          <ul>
            {squads.map((s) => (
              <li key={s.id}>
                <label>
                  <input type="checkbox" checked={ids.includes(s.id)} onChange={() => toggle(s.id)} />
                  {s.name}
                </label>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Çubuğun özet bölümü: etiket ve kalın değer yan yana (diğer bölümlerle aynı dil). */
export function FilterStat({ label, value, note }: { label: string; value: string; note?: ReactNode }) {
  return (
    <div className={`${bar.seg} ${styles.stat}`}>
      <span className={bar.label}>{label}</span>
      <strong>{value}</strong>
      {note ? <small>{note}</small> : null}
    </div>
  );
}
