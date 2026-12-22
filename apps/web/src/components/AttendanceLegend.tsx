import { FIRE_MIN_DAYS, FIRE_WINDOW } from "./AttendanceTable";
import marks from "./AttendanceTable.module.css";
import styles from "./AttendanceLegend.module.css";

// Katılım tablosunun işaret açıklaması; sonuç kartının başlığında durur. İşaretler tablodakiyle aynı sınıflardır.
// Anlam yalnız renge dayanmaz: işaretlerin şekli de ayrıdır.
export default function AttendanceLegend() {
  return (
    <ul className={styles.legend} aria-label="İşaretlerin anlamı">
      <li>
        <i className={marks.filled} aria-hidden="true" /> Kayıt var
      </li>
      <li>
        <i className={marks.empty} aria-hidden="true" /> Kayıt yok
      </li>
      <li>
        <i className={marks.none} aria-hidden="true" /> Ekipte değil
      </li>
      <li>
        <i className={marks.removed} aria-hidden="true" /> Kaldırıldı
      </li>
      <li>
        <span className={marks.fire} aria-hidden="true">
          {FIRE_MIN_DAYS}+
        </span>
        Son {FIRE_WINDOW} günde {FIRE_MIN_DAYS}+ kayıt
      </li>
    </ul>
  );
}
