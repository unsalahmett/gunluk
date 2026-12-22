"use client";

import { useActionState, useState } from "react";
import { type FeedbackStatusResult, setFeedbackStatus } from "@/app/(panel)/requests/feedback-status-action";
import type { FeedbackStatusOption } from "@/lib/request-detail-query";
import GlassSelect from "./GlassSelect";
// Görünüm sağ sütundaki yönlendirme formuyla aynı.
import styles from "./ReassignForm.module.css";

// 12 · GNL-3.7-T2 revize (PO, 20 Aralık) · Talep detayında geri bildirim durumu seçimi.
// Yalnız geri bildirim türündeki talepte ve yalnız sorumluya gösterilir; asıl denetim veritabanındadır.
// Seçenekler gunluk.feedback_statuses'tan gelir; koda yazılmaz.

const CONNECTION_ERROR = "Durum değiştirilemedi. Bağlantınızı kontrol edip tekrar deneyin.";

type Props = {
  requestId: string;
  options: FeedbackStatusOption[];
  /** Şu anki durum kodu; henüz yoksa null. */
  current: string | null;
};

export default function FeedbackStatusForm({ requestId, options, current }: Props) {
  const [value, setValue] = useState(current ?? "");

  const [state, formAction, pending] = useActionState<FeedbackStatusResult, FormData>(async () => {
    try {
      return await setFeedbackStatus(requestId, value);
    } catch {
      // Sunucuya ulaşılamadı (ör. bağlantı kesik)
      return { status: "error", message: CONNECTION_ERROR };
    }
  }, { status: "idle" });

  const unchanged = value === (current ?? "");
  const errorId = `feedback-status-${requestId}-error`;

  return (
    <form action={formAction} className={styles.form} aria-describedby={state.status === "error" ? errorId : undefined}>
      <GlassSelect
        label="Geri bildirim durumu"
        value={value}
        onChange={setValue}
        options={[
          ...(current ? [] : [{ value: "", label: "Durum seçin" }]),
          ...options.map((o) => ({ value: o.code, label: o.name })),
        ]}
      />

      <p className={styles.hint}>Seçtiğiniz durum katılımcının uygulamasında da aynı adla görünür.</p>

      {state.status === "error" && (
        <p id={errorId} role="alert" className={styles.error}>
          {state.message}
        </p>
      )}
      {state.status === "done" && !pending && (
        <p role="status" className={styles.done}>
          Durum kaydedildi.
        </p>
      )}

      <button type="submit" disabled={value === "" || unchanged || pending} className={styles.button}>
        {pending ? "Kaydediliyor…" : "Kaydet"}
      </button>
    </form>
  );
}