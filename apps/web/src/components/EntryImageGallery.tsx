"use client";

import { type CSSProperties, useActionState, useEffect, useRef, useState } from "react";
import {
  type ImageModerationResult,
  republishEntryImage,
  unpublishEntryImage,
} from "@/app/(panel)/records/image-moderation-actions";
import type { EntryImage } from "@/lib/entry-detail-query";
import { formatRecordDate } from "@/lib/record-format";
import styles from "./EntryImageGallery.module.css";

// Kayıt detay panelindeki görseller.
// - Görsele basınca büyük görüntüleyici açılır (←/→ ile gezinilir, Esc kapatır).
// - Kaldırma izni olana (gunluk/entries_moderation/update) her görselin köşesinde çarpı çıkar; çarpı gerekçe
//   penceresini açar. Gerekçe yazılmadan kaldırılamaz.
// - Kaldırılan görsel silinmez: "Kaldırılan görseller" bölümünde gerekçesiyle durur ve geri alınabilir.
// Yetkiyi asıl veritabanı denetler (image-moderation-actions.ts).

const CONNECTION_ERROR = "İşlem yapılamadı. Bağlantınızı kontrol edip tekrar deneyin.";
const REASON_MAX = 2000;
const QUICK_REASONS = ["Kişisel veri içeriyor", "Uygunsuz içerik", "Kayıtla ilgisiz", "Okunmuyor ya da bozuk"];

type Props = {
  images: EntryImage[];
  canModerate: boolean;
};

export default function EntryImageGallery({ images, canModerate }: Props) {
  const live = images.filter((i) => i.removal === null);
  const removed = images.filter((i) => i.removal !== null);
  const [viewing, setViewing] = useState<number | null>(null);
  const [removing, setRemoving] = useState<EntryImage | null>(null);

  if (images.length === 0) return null;

  return (
    <section className={styles.section} aria-labelledby="entry-images-title">
      <h3 id="entry-images-title" className={styles.heading}>
        Görseller <span>{live.length}</span>
      </h3>

      {live.length > 0 ? (
        <ul className={styles.grid} data-count={Math.min(live.length, 3)}>
          {live.map((image, i) => (
            <li key={image.id} className={styles.tile} style={{ "--n": i } as CSSProperties}>
              <button
                type="button"
                className={styles.open}
                onClick={() => setViewing(i)}
                aria-label={`Görsel ${i + 1} / ${live.length}: büyüt`}
              >
                {/* İmzalı URL kısa süreli ve her açılışta değişir; Next görsel önbelleğine alınmaz. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={image.url} alt="" loading="lazy" />
                <span className={styles.index} aria-hidden="true">
                  {String(i + 1).padStart(2, "0")}
                </span>
              </button>
              {canModerate && (
                <button
                  type="button"
                  className={styles.remove}
                  onClick={() => setRemoving(image)}
                  aria-label={`Görsel ${i + 1}'i kaldır`}
                  title="Görseli kaldır"
                >
                  <CrossIcon />
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.none}>Yayında görsel kalmadı.</p>
      )}

      {canModerate && removed.length > 0 && (
        <div className={styles.removed}>
          <h4 className={styles.removedHeading}>
            Kaldırılan görseller <span>{removed.length}</span>
          </h4>
          <ul className={styles.removedList}>
            {removed.map((image) => (
              <RemovedRow key={image.id} image={image} />
            ))}
          </ul>
        </div>
      )}

      {viewing !== null && live[viewing] && (
        <Viewer images={live} index={viewing} onIndex={setViewing} onClose={() => setViewing(null)} />
      )}
      {removing && <RemoveDialog key={removing.id} image={removing} onClose={() => setRemoving(null)} />}
    </section>
  );
}

/** Modal pencere: tarayıcının <dialog> öğesi (odak kapanı, Esc ve arka plan hazır gelir). */
export function useModal(onClose: () => void) {
  const ref = useRef<HTMLDialogElement>(null);
  // onClose her çizimde yeni fonksiyon olabilir; pencereyi yeniden açmamak için son hâli ref'te tutulur.
  const latest = useRef(onClose);
  useEffect(() => {
    latest.current = onClose;
  }, [onClose]);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    // Esc'yi "cancel" olayında yakala; kapanış durumla (state) yönetilir. "close" olayı dinlenmez: temizlikteki
    // close() geç tetiklenir ve StrictMode'un ikinci kurulumunda pencereyi kendiliğinden kapatırdı.
    const cancel = (event: Event) => {
      event.preventDefault();
      latest.current();
    };
    dialog.addEventListener("cancel", cancel);
    return () => {
      dialog.removeEventListener("cancel", cancel);
      if (dialog.open) dialog.close();
    };
  }, []);
  return ref;
}

export function Viewer({
  images,
  index,
  onIndex,
  onClose,
}: {
  images: EntryImage[];
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
}) {
  const ref = useModal(onClose);
  const count = images.length;
  const go = (step: number) => onIndex((index + step + count) % count);

  return (
    <dialog
      ref={ref}
      className={`${styles.dialog} ${styles.viewer}`}
      aria-label={`Görsel ${index + 1} / ${count}`}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") go(1);
        if (e.key === "ArrowLeft") go(-1);
      }}
      onClick={(e) => {
        // Görselin dışına (koyu alana) basınca kapanır.
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img key={images[index].id} src={images[index].url} alt={`Kayıt görseli ${index + 1} / ${count}`} className={styles.big} />
      <div className={styles.viewerBar}>
        <span className={styles.counter}>
          {String(index + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}
        </span>
        {count > 1 && (
          <>
            <button type="button" onClick={() => go(-1)} aria-label="Önceki görsel">
              ←
            </button>
            <button type="button" onClick={() => go(1)} aria-label="Sonraki görsel">
              →
            </button>
          </>
        )}
        <button type="button" onClick={onClose} className={styles.viewerClose}>
          Kapat
        </button>
      </div>
    </dialog>
  );
}

export function RemoveDialog({ image, onClose }: { image: EntryImage; onClose: () => void }) {
  const ref = useModal(onClose);
  const [reason, setReason] = useState("");
  const [state, formAction, pending] = useActionState<ImageModerationResult, FormData>(async () => {
    try {
      const result = await unpublishEntryImage(image.id, reason);
      if (result.status === "done") onClose();
      return result;
    } catch {
      return { status: "error", message: CONNECTION_ERROR };
    }
  }, { status: "idle" });

  const reasonId = `image-${image.id}-reason`;
  const errorId = `image-${image.id}-error`;
  return (
    <dialog ref={ref} className={`${styles.dialog} ${styles.confirm}`} aria-labelledby={`image-${image.id}-title`}>
      <form action={formAction} className={styles.confirmBody}>
        <div className={styles.confirmHead}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image.url} alt="" className={styles.thumb} />
          <div>
            <h3 id={`image-${image.id}-title`}>Görseli kaldır</h3>
            <p>
              Görsel kayıttan gizlenir ama silinmez. Bu paneldeki “Kaldırılan görseller” bölümünde gerekçesiyle durur;
              istediğiniz zaman geri alabilirsiniz.
            </p>
          </div>
        </div>

        <fieldset className={styles.quick}>
          <legend>Hızlı gerekçe</legend>
          {QUICK_REASONS.map((r) => (
            <button key={r} type="button" aria-pressed={reason === r} onClick={() => setReason(r)}>
              {r}
            </button>
          ))}
        </fieldset>

        <label htmlFor={reasonId} className={styles.label}>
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
          className={styles.textarea}
        />
        {state.status === "error" && (
          <p id={errorId} role="alert" className={styles.error}>
            {state.message}
          </p>
        )}

        <div className={styles.confirmActions}>
          <button type="button" onClick={onClose} disabled={pending}>
            Vazgeç
          </button>
          {/* Gerekçe yazılmadan onaylanamaz; sunucu ve veritabanı da boş gerekçeyi reddeder. */}
          <button type="submit" className="btn-danger" disabled={reason.trim() === "" || pending}>
            {pending ? "Kaldırılıyor…" : "Görseli kaldır"}
          </button>
        </div>
      </form>
    </dialog>
  );
}

function RemovedRow({ image }: { image: EntryImage }) {
  const [state, formAction, pending] = useActionState<ImageModerationResult, FormData>(async () => {
    try {
      return await republishEntryImage(image.id);
    } catch {
      return { status: "error", message: CONNECTION_ERROR };
    }
  }, { status: "idle" });

  return (
    <li className={styles.removedRow}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={image.url} alt="Kaldırılan görsel" className={styles.removedThumb} />
      <div className={styles.removedText}>
        {image.removal && (
          <>
            <time dateTime={image.removal.at}>{formatRecordDate(image.removal.at)}</time>
            <p>{image.removal.reason}</p>
          </>
        )}
        {state.status === "error" && (
          <p role="alert" className={styles.error}>
            {state.message}
          </p>
        )}
      </div>
      <form action={formAction}>
        <button type="submit" disabled={pending} className={styles.restore}>
          {pending ? "Geri alınıyor…" : "Geri al"}
        </button>
      </form>
    </li>
  );
}

export function CrossIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
    </svg>
  );
}
