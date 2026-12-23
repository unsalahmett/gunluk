import { getPanelRole } from "@/lib/panel-role";
import Breadcrumb from "./Breadcrumb";
import { PAGE_SIZE } from "@/lib/records-query";
import ThemeToggle from "./ThemeToggle";
import styles from "./TopBar.module.css";

// Üst çubuk: solda yol göstergesi ve sayfa açıklaması, sağda tema düğmesi. Arama üst çubukta değil, her sayfanın kendi tablosunun
// hemen üstündedir (TableSearch). Rol yoksa (ör. mentor) yalnız tema düğmesi çizilir.
export default async function TopBar() {
  const { role } = await getPanelRole();
  if (!role) {
    return (
      <header className={styles.bar}>
        <ThemeToggle />
      </header>
    );
  }
  // Sayfa açıklamaları başlığın altında, üst çubukta durur.
  const notes: Record<string, string> = {
    overview: role === "director" ? "Yalnız toplu sonuçlar; kişi bazlı veri gösterilmez." : "Programın güncel durumu.",
    records: `En yeni üstte · sayfa başına ${PAGE_SIZE} kayıt`,
    requests: "Gelen öneri ve destek talepleri; soldaki durum listesinden süzülür.",
    attendance: "Katılımcı × program günü · varsayılan: tüm ekipler, açık sprint",
    "team-comparison": "Kayıt bırakılan katılımcı-günü / toplam katılımcı-program günü.",
    "event-attendance": "QR ile yoklama · Online ve Mazeretli elle işaretlenir",
    "signup-approvals": "Günlük mobil uygulamasına katılmak isteyenler. Onaylanan kişi uygulamaya giriş yapabilir.",
    studio: "Bekleyen rezervasyon istekleri, en eskisi üstte. Onaylanan saat Stüdyo planında dolu görünür.",
    "program-calendar": "İterasyon, sprint ve etkinlikleri ekleyin ve düzenleyin.",
    "request-settings": "Yeni talebin hangi gruba düşeceği, gruplar ve üyeleri.",
  };
  return (
    <header className={styles.bar}>
      <Breadcrumb notes={notes} />
      <ThemeToggle />
    </header>
  );
}
