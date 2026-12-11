import type { CoverageRow } from "@/lib/coverage-query";
import styles from "./CoverageTable.module.css";

const percent = new Intl.NumberFormat("tr-TR", { style: "percent", maximumFractionDigits: 1 });

// 26 · GNL-3.5-T2 · Seçilen ekiplerin kapsama oranları aynı tabloda yan yana (AC3).
// Oran: kayıt bırakılan katılımcı-günü / toplam katılımcı-program günü (GNL-3.5-T1, AC1).
export default function CoverageTable({ rows }: { rows: CoverageRow[] }) {
  // Dar ekranda tablo sayfayı taşırmaz, kendi kutusunda yatay kaydırılır; kutu klavyeyle de kaydırılabilir.
  return (
    <div className={styles.scroll} role="region" aria-label="Ekip karşılaştırma tablosu" tabIndex={0}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">Ekip</th>
            <th scope="col">Kapsama oranı</th>
            <th scope="col">Kayıt bırakılan gün</th>
            <th scope="col">Katılımcı-gün</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.squad_id}>
              <th scope="row">{row.squad_name}</th>
              {/* Dönemde ekibin üyesi yoksa oran hesaplanamaz */}
              <td className={styles.rate}>{row.coverage === null ? "Üye yok" : percent.format(row.coverage)}</td>
              <td className={styles.number}>{row.entry_days}</td>
              <td className={styles.number}>{row.member_days}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
