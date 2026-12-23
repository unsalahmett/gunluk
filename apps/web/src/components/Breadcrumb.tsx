"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./TopBar.module.css";

const TITLES: Record<string, string> = {
  overview: "Genel bakış",
  records: "Kayıtlar",
  requests: "Talepler",
  attendance: "Katılım",
  "team-comparison": "Ekip karşılaştırma",
  "event-attendance": "Etkinlik katılımı",
  "signup-approvals": "Üyelik onayı",
  studio: "Stüdyo onayı",
  "program-calendar": "Program takvimi",
  "request-settings": "Talep ayarları",
};

// Sayfa başlığı üst çubukta durur: ana sayfalarda sayfanın adı (h1), alt sayfalarda yol göstergesi
// ("Talepler › Talep"; talebin kendi başlığı sayfada h1 olarak kalır). Sayfa gövdesinde ayrı bir h1 yoktur.
export default function Breadcrumb({ notes }: { notes: Record<string, string> }) {
  const parts = usePathname().split("/").filter(Boolean);
  const first = parts[0] ? TITLES[parts[0]] : undefined;
  if (!first) return null;
  if (parts.length < 2) {
    const note = notes[parts[0]];
    return (
      <div className={styles.heading}>
        <h1 className={styles.title}>{first}</h1>
        {note ? <p className={styles.note}>{note}</p> : null}
      </div>
    );
  }
  return (
    <nav className={`${styles.crumbs} ${styles.title}`} aria-label="Konum">
      <Link href={`/${parts[0]}`}>{first}</Link>
      <span aria-current="page">Talep</span>
    </nav>
  );
}
