"use client";

import styles from "./page.module.css";

// Tarayıcının tam ekran modunu açar ya da kapatır (projeksiyon için).
export default function FullscreenButton() {
  function toggle() {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void document.documentElement.requestFullscreen().catch(() => {
        // Tarayıcı izin vermediyse sayfa normal görünümde kalır; F11 de kullanılabilir.
      });
    }
  }

  return (
    <button type="button" onClick={toggle} className={styles.button}>
      Tam ekran
    </button>
  );
}
