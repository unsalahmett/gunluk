"use client";

import { useActionState, useState } from "react";
import { type ReviewResult, reviewStudioBooking } from "@/app/(panel)/studio/actions";
import { MAX_REJECT_NOTE_LENGTH } from "@/lib/studio-review";
import styles from "./StudioBookingReview.module.css";

// R · R-25 · Bekleyen stüdyo isteğinde "Onayla" ve "Reddet" (isteğe bağlı kısa not).
// Yetkiyi asıl denetleyen veritabanıdır (review_studio_booking). Karar verilince sayfa yenilenir, istek listeden çıkar.

const CONNECTION_ERROR = "İşlem yapılamadı. Bağlantınızı kontrol edip tekrar deneyin.";

export default function StudioBookingReview({ bookingId }: { bookingId: string }) {
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");
  const [state, formAction, pending] = useActionState<ReviewResult, FormData>(async (_previous, formData) => {
    const approve = formData.get("decision") === "approve";
    try {
      return await reviewStudioBooking(bookingId, approve, approve ? undefined : note);
    } catch {
      return { status: "error", message: CONNECTION_ERROR };
    }
  }, { status: "idle" });

  const noteId = `studio-${bookingId}-note`;
  const errorId = `studio-${bookingId}-error`;
  const error =
    state.status === "error" ? (
      <p id={errorId} role="alert" className={styles.error}>
        {state.message}
      </p>
    ) : null;

  if (!rejecting) {
    return (
      <form action={formAction} className={styles.form}>
        <div className={styles.actions}>
          <button type="submit" name="decision" value="approve" disabled={pending} className={styles.primary}>
            {pending ? "Kaydediliyor…" : "Onayla"}
          </button>
          <button type="button" disabled={pending} className={styles.button} onClick={() => setRejecting(true)}>
            Reddet
          </button>
        </div>
        {error}
      </form>
    );
  }

  return (
    <form action={formAction} className={styles.form}>
      <label htmlFor={noteId} className={styles.label}>
        Not (isteğe bağlı)
      </label>
      <textarea
        id={noteId}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        rows={2}
        maxLength={MAX_REJECT_NOTE_LENGTH}
        aria-describedby={state.status === "error" ? errorId : undefined}
        className={styles.textarea}
      />
      <p className={styles.hint}>Not, istek sahibine ret bildirimiyle gösterilir.</p>
      {error}
      <div className={styles.actions}>
        <button type="submit" name="decision" value="reject" disabled={pending} className={styles.danger}>
          {pending ? "Kaydediliyor…" : "Reddet"}
        </button>
        <button
          type="button"
          disabled={pending}
          className={styles.button}
          onClick={() => {
            setRejecting(false);
            setNote("");
          }}
        >
          Vazgeç
        </button>
      </div>
    </form>
  );
}
