"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import styles from "./LensNav.module.css";

// Seçili öğenin (aria-current) altında yaylanarak kayan gösterge. Sayfa değişse de bileşen yerinde kaldığı için
// gösterge eski konumundan yenisine kayar. Hareket azaltma tercihinde geçiş globals.css'te kapatılır.
export default function LensNav({ children, label }: { children: ReactNode; label: string }) {
  const nav = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const el = nav.current;
    if (!el) return;
    function place() {
      const root = nav.current;
      const active = root?.querySelector<HTMLElement>('[aria-current="page"]');
      if (!root || !active) return;
      root.style.setProperty("--lens-x", `${active.offsetLeft}px`);
      root.style.setProperty("--lens-w", `${active.offsetWidth}px`);
    }
    place();
    const observer = new ResizeObserver(place);
    observer.observe(el);
    return () => observer.disconnect();
  });

  return (
    <nav className={styles.nav} aria-label={label} ref={nav}>
      <span className={styles.lens} aria-hidden="true" />
      {children}
    </nav>
  );
}
