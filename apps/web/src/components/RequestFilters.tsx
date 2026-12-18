"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { NO_FILTERS, hasAnyFilter, type RequestFilters as Filters } from "@/lib/request-filters";
import type { FilterOption, InboxTab, RequestFilterOptions } from "@/lib/requests-query";
import { inboxHref } from "./RequestTabs";
import DateField from "./DateField";
import GlassSelect from "./GlassSelect";
import styles from "./RequestFilters.module.css";

type Props = {
  /** Seçili sekme; filtre değişince sekme korunur. */
  tab: InboxTab;
  options: RequestFilterOptions;
  values: Filters;
};

// 10 · GNL-3.6-T3 · Talep kutusu filtreleri (AC3): tür, durum, atanan grup, tarih aralığı.
// 05 · GNL-8.3-T1 · "Yalnız gecikenler" (AC3).
// 27 · GNL-3.6-T4 · İterasyon ("Tüm iterasyonlar" seçiliyken program_id boş eski talepler de görünür).
// Değişiklik adresi günceller; liste sunucuda yeniden hazırlanır, sayfa yenilenmez. Filtreler adreste durduğu için
// bağlantı paylaşılabilir. Seçenekler tablodan gelir (kabul kriteri 2).
export default function RequestFilters({ tab, options, values }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function apply(next: Filters) {
    startTransition(() => {
      router.replace(inboxHref(tab, next), { scroll: false });
    });
  }

  return (
    <form className={styles.filters} aria-busy={pending} onSubmit={(e) => e.preventDefault()}>
      <Select
        label="Tür"
        allLabel="Tüm türler"
        options={options.types}
        value={values.typeId}
        onChange={(typeId) => apply({ ...values, typeId })}
      />
      <Select
        label="Durum"
        allLabel="Tüm durumlar"
        options={options.statuses}
        value={values.status}
        onChange={(status) => apply({ ...values, status })}
      />
      <Select
        label="Atanan grup"
        allLabel="Tüm gruplar"
        options={options.groups}
        value={values.groupId}
        onChange={(groupId) => apply({ ...values, groupId })}
      />
      <Select
        label="İterasyon"
        allLabel="Tüm iterasyonlar"
        options={options.iterations}
        value={values.iterationId}
        onChange={(iterationId) => apply({ ...values, iterationId })}
      />
      <label className={styles.field}>
        <span className="sr-only">Başlangıç</span>
        <DateField label="Başlangıç" value={values.from ?? ""} onChange={(from) => apply({ ...values, from: from || null })} />
      </label>
      <label className={styles.field}>
        <span className="sr-only">Bitiş</span>
        <DateField label="Bitiş" value={values.to ?? ""} onChange={(to) => apply({ ...values, to: to || null })} />
      </label>
      <label className={styles.check}>
        <input
          type="checkbox"
          checked={values.overdue}
          onChange={(e) => apply({ ...values, overdue: e.target.checked })}
        />
        <span>Yalnız gecikenler</span>
      </label>
      {hasAnyFilter(values) ? (
        <button type="button" className={styles.clear} onClick={() => apply(NO_FILTERS)}>
          Filtreleri temizle
        </button>
      ) : null}
      {pending ? <span className={styles.status}>Güncelleniyor…</span> : null}
    </form>
  );
}

function Select({
  label,
  allLabel,
  options,
  value,
  onChange,
}: {
  label: string;
  allLabel: string;
  options: FilterOption[];
  value: string | null;
  onChange: (value: string | null) => void;
}) {
  return (
    <label className={styles.field}>
      <span className="sr-only">{label}</span>
      <GlassSelect
        label={label}
        value={value ?? ""}
        options={[{ value: "", label: allLabel }, ...options]}
        onChange={(v) => onChange(v === "" ? null : v)}
      />
    </label>
  );
}
