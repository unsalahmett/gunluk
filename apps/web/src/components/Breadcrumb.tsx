"use client";

import { usePathname } from "next/navigation";
import styles from "./TopBar.module.css";

const TITLES: Record<string, string> = {
  overview: "Genel bakış",
  records: "Kayıtlar",
  requests: "Talepler",
  attendance: "Katılım",
  "team-comparison": "Ekip karşılaştırma",
  "program-calendar": "Program takvimi",
  "request-settings": "Talep ayarları",
};

// "Panel › Sayfa" (talep detayında "Panel › Talepler › Talep").
export default function Breadcrumb() {
  const parts = usePathname().split("/").filter(Boolean);
  const first = parts[0] ? TITLES[parts[0]] : undefined;
  return (
    <nav className={styles.crumbs} aria-label="Konum">
      <span>Panel</span>
      {first ? <span aria-current={parts.length === 1 ? "page" : undefined}>{first}</span> : null}
      {parts.length > 1 ? <span aria-current="page">Talep</span> : null}
    </nav>
  );
}
