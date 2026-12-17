"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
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
  values: AttendanceFilterValues;
};

// Ekip ve tarih aralığı filtresi (GNL-3.4 AC1). Değişiklik adresi günceller; tablo sunucuda yeniden
// hazırlanır ama sayfa yenilenmez (AC6). Filtreler adreste durduğu için bağlantı paylaşılabilir.
export default function AttendanceFilters({ participantId, path, squads, allSquadsOption = true, values }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function apply(next: AttendanceFilterValues) {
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

  return (
    <form className={styles.filters} aria-busy={pending} onSubmit={(e) => e.preventDefault()}>
      <label className={styles.field}>
        <span className="sr-only">Ekip</span>
        <GlassSelect
          label="Ekip"
          value={values.squadId === null ? "" : String(values.squadId)}
          options={[
            ...(allSquadsOption ? [{ value: "", label: "Tüm ekipler" }] : []),
            ...squads.map((s) => ({ value: String(s.id), label: s.name })),
          ]}
          onChange={(v) => apply({ ...values, squadId: v === "" ? null : Number(v) })}
        />
      </label>
      <label className={styles.field}>
        <span className="sr-only">Başlangıç</span>
        <DateField label="Başlangıç" value={values.from} onChange={(from) => apply({ ...values, from })} />
      </label>
      <label className={styles.field}>
        <span className="sr-only">Bitiş</span>
        <DateField label="Bitiş" value={values.to} onChange={(to) => apply({ ...values, to })} />
      </label>
      {pending ? <span className={styles.status}>Güncelleniyor…</span> : null}
    </form>
  );
}
