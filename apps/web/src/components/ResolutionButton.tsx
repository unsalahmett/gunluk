"use client";

import { useActionState } from "react";
import { type MarkResolutionResult, markMessageAsResolution } from "@/app/(panel)/requests/resolution-actions";
import styles from "./ResolutionButton.module.css";

// 14 · GNL-3.8-T1 · Yazışmadaki bir mesajın yanında "Çözüm olarak işaretle" düğmesi.
// Düğme yalnız talebin sorumlusuna gösterilir (talep sahibine görünmez); asıl kontrol veritabanındadır.

const CONNECTION_ERROR = "Çözüm işaretlenemedi. Bağlantınızı kontrol edip tekrar deneyin.";

export default function ResolutionButton({ messageId }: { messageId: string }) {
  const [state, formAction, pending] = useActionState<MarkResolutionResult, FormData>(async () => {
    try {
      return await markMessageAsResolution(messageId);
    } catch {
      // Sunucuya ulaşılamadı (ör. bağlantı kesik)
      return { status: "error", message: CONNECTION_ERROR };
    }
  }, { status: "idle" });

  return (
    <form action={formAction} className={styles.form}>
      <button type="submit" disabled={pending} className={styles.button}>
        {pending ? "İşaretleniyor…" : "Çözüm olarak işaretle"}
      </button>
      {state.status === "error" && (
        <p role="alert" className={styles.error}>
          {state.message}
        </p>
      )}
    </form>
  );
}
