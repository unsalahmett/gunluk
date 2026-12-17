import styles from "./AttendanceLegend.module.css";

// Katılım tablosunun işaret açıklaması. Anlam yalnız renge dayanmaz: işaretlerin şekli de ayrıdır.
export default function AttendanceLegend() {
  return (
    <ul className={styles.legend} aria-label="İşaretlerin anlamı">
      <li>
        <i className={styles.filled} aria-hidden="true" /> Kayıt var
      </li>
      <li>
        <i className={styles.empty} aria-hidden="true" /> Kayıt yok
      </li>
      <li>
        <i className={styles.none} aria-hidden="true" /> O gün ekipte değil
      </li>
      <li>
        <i className={styles.removed} aria-hidden="true" /> Girdi, kaldırıldı
      </li>
      <li>
        <span className={styles.fire}>Ad</span> Son 7 program gününde 4+ kayıt bırakanlar
      </li>
    </ul>
  );
}
