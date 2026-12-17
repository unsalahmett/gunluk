import Form from "next/form";
import Link from "next/link";
import { type FilterOption, type SprintOption, sprintLabel } from "@/lib/filter-options";
import { kindLabel } from "@/lib/record-format";
import { QUERY_MAX_LENGTH, RECORD_KINDS, hasActiveFilters, type RecordsFilters } from "@/lib/records-filters";
import DateField from "./DateField";
import Icon from "./Icon";
import GlassSelect from "./GlassSelect";
import styles from "./RecordsFilterForm.module.css";

type RecordsFilterFormProps = {
  /** Formun gönderildiği sayfa, ör. "/records". */
  action: string;
  filters: RecordsFilters;
  squads: FilterOption[];
  sprints: SprintOption[];
};

// 08 · GNL-3.2-T2 · Liste üstündeki arama kutusu ve filtreler (AC2). Gönderilince değerler URL'ye yazılır
// (?q=&squad=&sprint=&kind=&from=&to=) ve sayfa 1'e döner; liste URL'den okunur (records-filters.ts).
export default function RecordsFilterForm({ action, filters, squads, sprints }: RecordsFilterFormProps) {
  return (
    // Filtreler değişince (ör. "Filtreleri temizle") alanlar URL'deki değerlerle yeniden kurulsun diye key verilir.
    <Form action={action} className={styles.form} role="search" key={JSON.stringify(filters)}>
      <label className={styles.query}>
        <span className="sr-only">Ara</span>
        <Icon name="search" size={16} />
        <input
          type="search"
          name="q"
          defaultValue={filters.query ?? ""}
          maxLength={QUERY_MAX_LENGTH}
          placeholder="Katılımcı adı ya da kayıt metni"
        />
      </label>

      <label>
        <span className="sr-only">Ekip</span>
        <GlassSelect
          name="squad"
          label="Ekip"
          defaultValue={String(filters.squadIds?.[0] ?? "")}
          options={[{ value: "", label: "Tüm ekipler" }, ...squads.map((s) => ({ value: String(s.id), label: s.name }))]}
        />
      </label>
      <label>
        <span className="sr-only">Sprint</span>
        <GlassSelect
          name="sprint"
          label="Sprint"
          defaultValue={String(filters.sprintId ?? "")}
          options={[{ value: "", label: "Tüm sprintler" }, ...sprints.map((s) => ({ value: String(s.id), label: sprintLabel(s) }))]}
        />
      </label>
      <label>
        <span className="sr-only">Tür</span>
        <GlassSelect
          name="kind"
          label="Tür"
          defaultValue={String(filters.kinds?.[0] ?? "")}
          options={[{ value: "", label: "Tüm türler" }, ...RECORD_KINDS.map((k) => ({ value: k, label: kindLabel(k) }))]}
        />
      </label>
      <label>
        <span className="sr-only">Başlangıç</span>
        <DateField name="from" label="Başlangıç" defaultValue={filters.from ?? ""} />
      </label>

      <label>
        <span className="sr-only">Bitiş</span>
        <DateField name="to" label="Bitiş" defaultValue={filters.to ?? ""} />
      </label>

      <div className={styles.actions}>
        <button type="submit">Ara</button>
        {hasActiveFilters(filters) && <Link href={action}>Filtreleri temizle</Link>}
      </div>
    </Form>
  );
}
