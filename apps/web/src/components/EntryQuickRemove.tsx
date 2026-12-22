"use client";

import { useActionState, useState } from "react";
import {
  type ModerationResult,
  republishEntry,
  unpublishEntry,
} from "@/app/(panel)/records/moderation-actions";
import { useModal } from "./EntryImageGallery";
import dialogStyles from "./EntryImageGallery.module.css";
import styles from "./EntryQuickRemove.module.css";

// Kayıt listesinde satırdan hızlı kaldırma (GNL-8.2 ile aynı işlem: gunluk.unpublish_entry / republish_entry).
// - Yayındaki kayıtta çöp kutusu düğmesi: ortada gerekçe penceresi açılır; gerekçe yazılmadan kaldırılamaz.
// - Kaldırılmış kayıtta "Geri al" düğmesi: tek tıkla yayına döner.
// Kaldırma silme değildir: kayıt gizlenir, detay panelinde gerekçesiyle durur. Yetkiyi veritabanı denetler.

const CONNECTION_ERROR =
  "İşlem yapılamadı. Bağlantınızı kontrol edip tekrar deneyin.";
const REASON_MAX = 2000;
const QUICK_REASONS = [
  "Uygunsuz içerik",
  "Kişisel veri içeriyor",
  "Yinelenen kayıt",
  "Test kaydı",
];

type Props = {
  entryId: string;
  removed: boolean;
  /** Pencerede kaydı tanıtmak için: "Ad Soyad · metnin başı". */
  summary: string;
};

export default function EntryQuickRemove({ entryId, removed, summary }: Props) {
  const [open, setOpen] = useState(false);

  if (removed) return <QuickRestore entryId={entryId} />;

  return (
    <>
      <button
        type="button"
        className={styles.trigger}
        onClick={() => setOpen(true)}
        aria-label={`Kaydı kaldır: ${summary}`}
        title="Kaydı kaldır"
      >
        <TrashIcon />
      </button>
      {open && (
        <RemoveEntryDialog
          entryId={entryId}
          summary={summary}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

function RemoveEntryDialog({
  entryId,
  summary,
  onClose,
}: {
  entryId: string;
  summary: string;
  onClose: () => void;
}) {
  const ref = useModal(onClose);
  const [reason, setReason] = useState("");
  const [state, formAction, pending] = useActionState<
    ModerationResult,
    FormData
  >(
    async () => {
      try {
        const result = await unpublishEntry(entryId, reason);
        if (result.status === "done") onClose();
        return result;
      } catch {
        return { status: "error", message: CONNECTION_ERROR };
      }
    },
    { status: "idle" },
  );

  const titleId = `entry-${entryId}-remove-title`;
  const reasonId = `entry-${entryId}-remove-reason`;
  const errorId = `entry-${entryId}-remove-error`;
  return (
    <dialog
      ref={ref}
      className={`${dialogStyles.dialog} ${dialogStyles.confirm}`}
      aria-labelledby={titleId}
    >
      <form action={formAction} className={dialogStyles.confirmBody}>
        <div>
          <h3 id={titleId} className={styles.title}>
            Kaydı kaldır
          </h3>
          <p className={styles.summary}>{summary}</p>
          <p className={styles.note}>
            Kayıt silinmez, programdakilerden gizlenir. Kayıt sahibi kaydını ve
            gerekçeyi görür. Detay panelinden ya da listedeki “Geri al” ile geri
            alabilirsiniz.
          </p>
        </div>

        <fieldset className={dialogStyles.quick}>
          <legend>Hızlı gerekçe</legend>
          {QUICK_REASONS.map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={reason === r}
              onClick={() => setReason(r)}
            >
              {r}
            </button>
          ))}
        </fieldset>

        <label htmlFor={reasonId} className={dialogStyles.label}>
          Gerekçe <span>zorunlu</span>
        </label>
        <textarea
          id={reasonId}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={3}
          maxLength={REASON_MAX}
          required
          placeholder="Neden kaldırıyorsunuz? Kayıt sahibi bu gerekçeyi görebilir."
          aria-describedby={state.status === "error" ? errorId : undefined}
          className={dialogStyles.textarea}
        />
        {state.status === "error" && (
          <p id={errorId} role="alert" className={dialogStyles.error}>
            {state.message}
          </p>
        )}

        <div className={dialogStyles.confirmActions}>
          <button type="button" onClick={onClose} disabled={pending}>
            Vazgeç
          </button>
          {/* Gerekçe yazılmadan onaylanamaz; sunucu ve veritabanı da boş gerekçeyi reddeder. */}
          <button
            type="submit"
            className="btn-danger"
            disabled={reason.trim() === "" || pending}
          >
            {pending ? "Kaldırılıyor…" : "Kaydı kaldır"}
          </button>
        </div>
      </form>
    </dialog>
  );
}

function QuickRestore({ entryId }: { entryId: string }) {
  const [state, formAction, pending] = useActionState<
    ModerationResult,
    FormData
  >(
    async () => {
      try {
        return await republishEntry(entryId);
      } catch {
        return { status: "error", message: CONNECTION_ERROR };
      }
    },
    { status: "idle" },
  );

  return (
    <form action={formAction} className={styles.restoreForm}>
      <button
        type="submit"
        disabled={pending}
        className={styles.restore}
        title={
          state.status === "error" ? state.message : "Kaydı yayına geri al"
        }
        aria-describedby={
          state.status === "error"
            ? `entry-${entryId}-restore-error`
            : undefined
        }
      >
        {pending ? "…" : "Geri al"}
      </button>
      {state.status === "error" && (
        <span
          id={`entry-${entryId}-restore-error`}
          role="alert"
          className={styles.restoreError}
        >
          {state.message}
        </span>
      )}
    </form>
  );
}

function TrashIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 16 16"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
    >
      <path
        d="M2.5 4h11M6 4V2.5h4V4M4 4l.7 9.5h6.6L12 4M6.8 6.5v5M9.2 6.5v5"
        strokeLinecap="square"
      />
    </svg>
  );
}
