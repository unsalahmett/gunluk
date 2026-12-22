import Form from "next/form";
import { type FilterOption, type SprintOption, sprintLabel } from "@/lib/filter-options";
import { kindGroupsOf, type RecordsFilters } from "@/lib/records-filters";
import DateField from "./DateField";
import GlassSelect from "./GlassSelect";
import styles from "./RecordsFilterForm.module.css";

type RecordsFilterFormProps = {
  /** Formun gönderildiği sayfa, ör. "/records". */
  action: string;
  filters: RecordsFilters;
  squads: FilterOption[];
  sprints: SprintOption[];
};

// 08 · GNL-3.2-T2 · Liste üstündeki filtreler (AC2). Gönderilince değerler URL'ye yazılır
// (?squad=&sprint=&kind=&from=&to=, arama ?q= korunur) ve sayfa 1'e döner; liste URL'den okunur (records-filters.ts).
// Arama kutusu tablonun hemen üstündedir (TableSearch); ifadesi burada gizli alanla korunur.
// Düzen (21 Aralık, sade): aramanın yanında tek satır; her filtre ince kenarlı alan (küçük etiket + değer), değer
// seçiliyse kenarı amber. Sağda "Uygula".
// Tür seçimi tablonun üstündeki sekmelerdedir; seçili tür de gizli alanla korunur.
export default function RecordsFilterForm({ action, filters, squads, sprints }: RecordsFilterFormProps) {
  return (
    // Filtreler değişince (ör. "Filtreleri temizle") alanlar URL'deki değerlerle yeniden kurulsun diye key verilir.
    <Form action={action} className={styles.form} role="search" key={JSON.stringify(filters)}>
      <div className={styles.filters}>
        <div className={styles.cell} data-active={filters.squadIds ? "" : undefined}>
          <div className={styles.field}>
          <span className={styles.label} aria-hidden="true">
            Ekip
          </span>
          <GlassSelect
            bare
            name="squad"
            label="Ekip"
            defaultValue={String(filters.squadIds?.[0] ?? "")}
            options={[{ value: "", label: "Tüm ekipler" }, ...squads.map((s) => ({ value: String(s.id), label: s.name }))]}
          />
          </div>
        </div>
        <div className={styles.cell} data-active={filters.sprintId !== null ? "" : undefined}>
          <div className={styles.field}>
          <span className={styles.label} aria-hidden="true">
            Sprint
          </span>
          <GlassSelect
            bare
            name="sprint"
            label="Sprint"
            defaultValue={String(filters.sprintId ?? "")}
            options={[{ value: "", label: "Tüm sprintler" }, ...sprints.map((s) => ({ value: String(s.id), label: sprintLabel(s) }))]}
          />
          </div>
        </div>
        <div
          className={styles.cell}
          role="group"
          aria-labelledby="records-range-label"
          data-active={filters.from || filters.to ? "" : undefined}
        >
          <div className={styles.field}>
          <span id="records-range-label" className={styles.label}>
            Tarih aralığı
          </span>
          <div className={styles.rangeInputs}>
            <DateField bare name="from" label="Başlangıç" defaultValue={filters.from ?? ""} />
            <span className={styles.arrow} aria-hidden="true">
              →
            </span>
            <DateField bare name="to" label="Bitiş" defaultValue={filters.to ?? ""} />
          </div>
          </div>
        </div>
        <div className={styles.apply}>
          <button type="submit" className={styles.submit}>
            Uygula
          </button>
        </div>
      </div>

      {filters.query ? <input type="hidden" name="q" value={filters.query} /> : null}
      {filters.kinds && kindGroupsOf(filters.kinds).map((k) => <input key={k} type="hidden" name="kind" value={k} />)}
    </Form>
  );
}
