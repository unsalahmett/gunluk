import { getPanelRole } from "@/lib/panel-role";
import SearchBox from "./SearchBox";
import Breadcrumb from "./Breadcrumb";
import styles from "./TopBar.module.css";

const DATE = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Istanbul" });

// Üst çubuk: yol göstergesi, Program ekibi için kayıtlarda arama (Kayıtlar sayfasının ?q= filtresine gider) ve bugünün
// tarihi. Direktörlük kişi bazlı veri aramaz, arama kutusu yok. Rol yoksa (ör. mentor) hiçbir şey çizilmez.
// Tarih istek anında okunur; bileşen Suspense içindedir (cacheComponents).
export default async function TopBar() {
  const { role } = await getPanelRole();
  if (!role) return null;
  return (
    <header className={styles.bar}>
      <Breadcrumb />
      {role === "program" ? <SearchBox /> : null}
      <time className={styles.date}>{DATE.format(new Date())}</time>
    </header>
  );
}
