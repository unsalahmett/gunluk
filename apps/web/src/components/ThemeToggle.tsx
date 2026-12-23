"use client";

import { useSyncExternalStore } from "react";
import styles from "./ThemeToggle.module.css";

type Theme = "light" | "dark";

// Tema <html data-theme> üzerinde durur; değişince tarayıcıya kaydedilir (layout.tsx'teki betik sonraki açılışta okur).
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

const read = (): Theme => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");

// Tek düğme: açık temada güneş, koyu temada ay görünür. Hangi simgenin görüneceğini CSS belirler;
// böylece koyu temada sayfa açılırken bir an güneş görünmez.
export default function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, read, () => "light" as Theme);
  const next: Theme = theme === "dark" ? "light" : "dark";
  const label = next === "dark" ? "Koyu temaya geç" : "Açık temaya geç";

  function toggle() {
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("panel-tema", next);
    } catch {
      // Depolama kapalıysa tercih yalnız bu açılış için geçerli olur.
    }
  }

  return (
    <button type="button" className={styles.toggle} aria-label={label} title={label} onClick={toggle}>
      <svg className={styles.sun} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4" />
      </svg>
      <svg className={styles.moon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M20.5 14.2A8.5 8.5 0 1 1 9.8 3.5a6.8 6.8 0 0 0 10.7 10.7Z" />
        <path d="M17.5 3.5v3M16 5h3" strokeWidth="1.5" />
      </svg>
    </button>
  );
}
