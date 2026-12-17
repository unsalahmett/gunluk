"use client";

import { useActionState, useState } from "react";
import { type ModerationResult, republishEntry, unpublishEntry } from "@/app/(panel)/records/moderation-actions";
import styles from "./EntryModeration.module.css";

// 04 · GNL-8.2-T2 · Kayıt detay panelinde "Yayından kaldır" (gerekçe zorunlu) ve "Geri al".
// Yalnız kaldırma izni olana gösterilir (gunluk/entries_moderation/update); yetkiyi asıl denetleyen veritabanıdır.
// Kaldırılan kayıt "Kaldırıldı" etiketi ve gerekçesiyle EntryDetailPanel'de görünür; bu bileşen yalnız düğmeler.

const CONNECTION_ERROR = "İşlem yapılamadı. Bağlantınızı kontrol edip tekrar deneyin.";

type Props = {
  entryId: string;
  /** Kayıt şu an kaldırılmış mı? true ise "Geri al", false ise "Yayından kaldır" gösterilir. */
  removed: boolean;
};

export default function EntryModeration({ entryId, removed }: Props) {
  return removed ? <RestoreForm entryId={entryId} /> : <RemoveForm entryId={entryId} />;
}

function RemoveForm({ entryId }: { entryId: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [state, formAction, pending] = useActionState<ModerationResult, FormData>(async () => {
    try {
      return await unpublishEntry(entryId, reason);
    } catch {
      return { status: "error", message: CONNECTION_ERROR };
    }
  }, { status: "idle" });

  if (!open) {
    return (
      <button type="button" className={styles.button} onClick={() => setOpen(true)}>
        Yayından kaldır
      </button>
    );
  }

  const reasonId = `unpublish-${entryId}-reason`;
  const errorId = `unpublish-${entryId}-error`;
  return (
    <form action={formAction} className={styles.form}>
      <label htmlFor={reasonId} className={styles.label}>
        Gerekçe
      </label>
      <textarea
        id={reasonId}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        rows={3}
        maxLength={2000}
        required
        aria-describedby={state.status === "error" ? errorId : undefined}
        className={styles.textarea}
      />
      <p className={styles.hint}>
        Kayıt programdakilere görünmez; kayıt sahibi kaydını ve bu gerekçeyi görür. Ayrı bildirim gönderilmez.
      </p>
      {state.status === "error" && (
        <p id={errorId} role="alert" className={styles.error}>
          {state.message}
        </p>
      )}
      <div className={styles.actions}>
        {/* Gerekçe yazılmadan onaylanamaz (AC1); sunucu ve veritabanı da boş gerekçeyi reddeder. */}
        <button type="submit" disabled={reason.trim() === "" || pending} className={styles.danger}>
          {pending ? "Kaldırılıyor…" : "Kaldır"}
        </button>
        <button
          type="button"
          disabled={pending}
          className={styles.button}
          onClick={() => {
            setOpen(false);
            setReason("");
          }}
        >
          Vazgeç
        </button>
      </div>
    </form>
  );
}

function RestoreForm({ entryId }: { entryId: string }) {
  const [state, formAction, pending] = useActionState<ModerationResult, FormData>(async () => {
    try {
      return await republishEntry(entryId);
    } catch {
      return { status: "error", message: CONNECTION_ERROR };
    }
  }, { status: "idle" });

  return (
    <form action={formAction} className={styles.form}>
      {state.status === "error" && (
        <p role="alert" className={styles.error}>
          {state.message}
        </p>
      )}
      <button type="submit" disabled={pending} className={styles.button}>
        {pending ? "Geri alınıyor…" : "Geri al"}
      </button>
    </form>
  );
}
