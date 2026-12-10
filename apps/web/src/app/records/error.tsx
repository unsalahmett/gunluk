"use client";

import { useEffect } from "react";
import styles from "./page.module.css";

// 07 · GNL-3.2-T1 · Kayıtlar, ekip ya da sprint seçenekleri yüklenemezse sayfa çökmez; bu ekran çıkar (QA raporu).
// Kullanıcıya iç ayrıntı gösterilmez, hata konsola kaydedilir. "Tekrar dene" sayfayı sunucudan yeniden ister.
export default function RecordsError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error("Kayıtlar sayfası yüklenemedi", error);
  }, [error]);

  return (
    <main>
      <h1>Kayıtlar yüklenemedi</h1>
      <p>Bağlantınızı kontrol edip tekrar deneyin.</p>
      <button type="button" className={styles.clear} onClick={() => retry()}>
        Tekrar dene
      </button>
    </main>
  );
}
