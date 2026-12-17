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

export default function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, read, () => "light" as Theme);

  function choose(next: Theme) {
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("panel-tema", next);
    } catch {
      // Depolama kapalıysa tercih yalnız bu açılış için geçerli olur.
    }
  }

  return (
    <div className={styles.group} role="group" aria-label="Tema" data-theme-now={theme}>
      <span className={styles.lens} aria-hidden="true" />
      <button type="button" aria-pressed={theme === "light"} onClick={() => choose("light")}>
        Açık
      </button>
      <button type="button" aria-pressed={theme === "dark"} onClick={() => choose("dark")}>
        Koyu
      </button>
    </div>
  );
}
