import Form from "next/form";
import Link from "next/link";
import { type FilterOption, type SprintOption, sprintLabel } from "@/lib/filter-options";
import { kindLabel } from "@/lib/record-format";
import { QUERY_MAX_LENGTH, RECORD_KINDS, hasActiveFilters, type RecordsFilters } from "@/lib/records-filters";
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
        <span>Ara</span>
        <input
          type="search"
          name="q"
          defaultValue={filters.query ?? ""}
          maxLength={QUERY_MAX_LENGTH}
          placeholder="Katılımcı adı ya da kayıt metni"
        />
      </label>

      <label>
        <span>Ekip</span>
        <select name="squad" defaultValue={filters.squadIds?.[0] ?? ""}>
          <option value="">Tüm ekipler</option>
          {squads.map((squad) => (
            <option key={squad.id} value={squad.id}>
              {squad.name}
            </option>
          ))}
        </select>
      </label>

      <label>
        <span>Sprint</span>
        <select name="sprint" defaultValue={filters.sprintId ?? ""}>
          <option value="">Tüm sprintler</option>
          {sprints.map((sprint) => (
            <option key={sprint.id} value={sprint.id}>
              {sprintLabel(sprint)}
            </option>
          ))}
        </select>
      </label>

      <label>
        <span>Tür</span>
        <select name="kind" defaultValue={filters.kinds?.[0] ?? ""}>
          <option value="">Tüm türler</option>
          {RECORD_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {kindLabel(kind)}
            </option>
          ))}
        </select>
      </label>

      <label>
        <span>Başlangıç</span>
        <input type="date" name="from" defaultValue={filters.from ?? ""} />
      </label>

      <label>
        <span>Bitiş</span>
        <input type="date" name="to" defaultValue={filters.to ?? ""} />
      </label>

      <div className={styles.actions}>
        <button type="submit">Ara</button>
        {hasActiveFilters(filters) && <Link href={action}>Filtreleri temizle</Link>}
      </div>
    </Form>
  );
}
