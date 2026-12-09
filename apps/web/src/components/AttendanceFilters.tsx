"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import type { Squad } from "@/lib/attendance-query";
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
        <span>Ekip</span>
        <select
          value={values.squadId ?? ""}
          onChange={(e) =>
            apply({ ...values, squadId: e.target.value === "" ? null : Number(e.target.value) })
          }
        >
          {allSquadsOption ? <option value="">Tüm ekipler</option> : null}
          {squads.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <label className={styles.field}>
        <span>Başlangıç</span>
        <input
          type="date"
          value={values.from}
          max={values.to || undefined}
          onChange={(e) => apply({ ...values, from: e.target.value })}
        />
      </label>
      <label className={styles.field}>
        <span>Bitiş</span>
        <input
          type="date"
          value={values.to}
          min={values.from || undefined}
          onChange={(e) => apply({ ...values, to: e.target.value })}
        />
      </label>
      {pending ? <span className={styles.status}>Güncelleniyor…</span> : null}
    </form>
  );
}
