import Form from "next/form";
import type { CoverageFilters } from "@/lib/coverage-filters";
import { type FilterOption, type SprintOption, sprintLabel } from "@/lib/filter-options";
import styles from "./CoverageFilterForm.module.css";

type CoverageFilterFormProps = {
  /** Formun gönderildiği sayfa, ör. "/team-comparison". */
  action: string;
  filters: CoverageFilters;
  squads: FilterOption[];
  sprints: SprintOption[];
};

// 26 · GNL-3.5-T2 · Dönem (sprint ya da tarih aralığı, AC2) ve ekip seçimi (birden çok, AC3). Gönderilince seçim
// URL'ye yazılır (?sprint=&from=&to=&squad=) ve oranlar yeniden okunur.
export default function CoverageFilterForm({ action, filters, squads, sprints }: CoverageFilterFormProps) {
  const { period, squadIds } = filters;

  return (
    // Seçim değişince alanlar URL'deki değerlerle yeniden kurulsun diye key verilir.
    <Form action={action} className={styles.form} key={JSON.stringify(filters)}>
      <fieldset className={styles.period}>
        <legend>Dönem</legend>
        <label>
          <span>Sprint</span>
          <select name="sprint" defaultValue={period.kind === "sprint" ? period.sprintId : ""}>
            <option value="">Tarih aralığı</option>
            {sprints.map((sprint) => (
              <option key={sprint.id} value={sprint.id}>
                {sprintLabel(sprint)}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Başlangıç</span>
          <input type="date" name="from" defaultValue={period.kind === "range" ? (period.from ?? "") : ""} />
        </label>
        <label>
          <span>Bitiş</span>
          <input type="date" name="to" defaultValue={period.kind === "range" ? (period.to ?? "") : ""} />
        </label>
        <p className={styles.hint}>Sprint seçiliyse tarih alanları kullanılmaz.</p>
      </fieldset>

      <fieldset className={styles.squads}>
        <legend>Ekipler</legend>
        {squads.map((squad) => (
          <label key={squad.id} className={styles.squad}>
            <input
              type="checkbox"
              name="squad"
              value={squad.id}
              defaultChecked={squadIds?.includes(squad.id) ?? false}
            />
            {squad.name}
          </label>
        ))}
        <p className={styles.hint}>Hiçbiri seçilmezse bütün ekipler gösterilir.</p>
      </fieldset>

      <button type="submit">Göster</button>
    </Form>
  );
}
