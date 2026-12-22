"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { Squad } from "@/lib/attendance-query";
import DateField from "./DateField";
import GlassSelect from "./GlassSelect";
import styles from "./AttendanceFilters.module.css";

export type AttendanceFilterValues = {
  /** null: tüm ekipler. */
  squadId: number | null;
  from: string;
  to: string;
};

type Props = {
  /** Açık kayıt geçmişi paneli; filtre değişince panel kapanmaz, yeni aralığa göre yenilenir. */
  participantId: string | null;
  path: string;
  squads: Squad[];
  /** false: "Tüm ekipler" seçeneği gösterilmez (tek ekibi olan mentor, GNL-3.3-T4). */
  allSquadsOption?: boolean;
  /** Gösterilen aralık: adreste tarih yoksa açık sprintin tarihleri. */
  values: AttendanceFilterValues;
  /** true: adreste tarih yok, varsayılan aralık (açık sprint) gösteriliyor. */
  isDefaultRange: boolean;
  /** İstanbul bugünü (YYYY-MM-DD); hazır aralıklar buna göre hesaplanır (sunucuda, render saf kalsın). */
  today: string;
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

/** Haftanın pazartesi–cuma aralığı (program günleri hafta içi); offset -1 geçen hafta. */
function weekRange(today: string, offset: number): { from: string; to: string } {
  const t = Date.parse(`${today}T00:00:00Z`);
  const monday = t - ((new Date(t).getUTCDay() + 6) % 7) * DAY + offset * 7 * DAY;
  return { from: iso(monday), to: iso(monday + 4 * DAY) };
}

const SHORT = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", timeZone: "UTC" });
const short = (d: string) => SHORT.format(new Date(`${d}T00:00:00Z`));

// Ekip ve tarih aralığı filtresi (GNL-3.4 AC1). Ekip karşılaştırma çubuğuyla aynı dil: tek ince çubuk,
// seçim anında uygulanır, güncellenirken altta amber çizgi akar. Dönem için hazır aralıklar (açık sprint,
// bu hafta, geçen hafta); "Özel" seçilince tarih alanları açılır. Değişiklik adresi günceller; tablo sunucuda
// yeniden hazırlanır ama sayfa yenilenmez (AC6). Filtreler adreste durduğu için bağlantı paylaşılabilir.
export default function AttendanceFilters({
  participantId,
  path,
  squads,
  allSquadsOption = true,
  values,
  isDefaultRange,
  today,
}: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const thisWeek = weekRange(today, 0);
  const lastWeek = weekRange(today, -1);
  const same = (r: { from: string; to: string }) => r.from === values.from && r.to === values.to;
  const matched: Preset = isDefaultRange ? "sprint" : same(thisWeek) ? "thisWeek" : same(lastWeek) ? "lastWeek" : "custom";
  // "Özel" adres değişmeden de açılabilsin (alanlar o anki aralıkla dolu gelir).
  const [customOpen, setCustomOpen] = useState(false);
  const preset: Preset = customOpen ? "custom" : matched;

  function apply(next: { squadId: number | null; from: string | null; to: string | null }) {
    const params = new URLSearchParams();
    if (next.squadId !== null) params.set("squad", String(next.squadId));
    if (next.from) params.set("from", next.from);
    if (next.to) params.set("to", next.to);
    if (participantId) params.set("participant", participantId);
    const query = params.toString();
    startTransition(() => {
      router.replace(query ? `${path}?${query}` : path, { scroll: false });
    });
  }

  function choose(p: Preset) {
    if (p === "custom") {
      setCustomOpen(true);
      return;
    }
    setCustomOpen(false);
    const range = p === "sprint" ? { from: null, to: null } : p === "thisWeek" ? thisWeek : lastWeek;
    apply({ squadId: values.squadId, ...range });
  }

  const keepRange = isDefaultRange && preset !== "custom" ? { from: null, to: null } : { from: values.from, to: values.to };

  return (
    <form className={styles.bar} aria-busy={pending} onSubmit={(e) => e.preventDefault()}>
      <div className={styles.seg} role="group" aria-labelledby="attendance-period-label">
        <span id="attendance-period-label" className={styles.label}>
          Dönem
        </span>
        <div className={styles.toggle} role="radiogroup" aria-label="Hazır aralık">
          {PRESETS.map((p) => (
            <button key={p.value} type="button" role="radio" aria-checked={preset === p.value} onClick={() => choose(p.value)}>
              {p.label}
            </button>
          ))}
        </div>
        {preset === "custom" ? (
          <div className={styles.range}>
            <DateField
              bare
              label="Başlangıç"
              value={values.from}
              onChange={(from) => apply({ squadId: values.squadId, from, to: values.to })}
            />
            <span aria-hidden="true">→</span>
            <DateField
              bare
              label="Bitiş"
              value={values.to}
              onChange={(to) => apply({ squadId: values.squadId, from: values.from, to })}
            />
          </div>
        ) : values.from && values.to ? (
          <span className={styles.dates}>
            {short(values.from)} – {short(values.to)}
          </span>
        ) : null}
      </div>

      <div className={styles.seg}>
        <span className={styles.label} aria-hidden="true">
          Ekip
        </span>
        <div className={styles.squad}>
          <GlassSelect
            bare
            label="Ekip"
            value={values.squadId === null ? "" : String(values.squadId)}
            options={[
              ...(allSquadsOption ? [{ value: "", label: "Tüm ekipler" }] : []),
              ...squads.map((s) => ({ value: String(s.id), label: s.name })),
            ]}
            onChange={(v) => apply({ squadId: v === "" ? null : Number(v), ...keepRange })}
          />
        </div>
      </div>
    </form>
  );
}
