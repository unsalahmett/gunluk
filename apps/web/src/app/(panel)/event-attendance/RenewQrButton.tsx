"use client";

import { useState, useTransition } from "react";
import { renewQrToken } from "./actions";
import styles from "./page.module.css";

// 03 · GNL-6.4-T2 · QR'ı yenile: yeni anahtar yazılır, eski QR artık okutulamaz. Yanlışlıkla basılmasın diye
// ikinci bir onay ister. Açık tam ekran sayfası da yenilenmelidir.

const CONNECTION_ERROR = "QR yenilenemedi. Bağlantınızı kontrol edip tekrar deneyin.";

export default function RenewQrButton({ eventId }: { eventId: number }) {
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<{ kind: "error" | "done"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function renew() {
    setMessage(null);
    startTransition(async () => {
      try {
        const result = await renewQrToken(eventId);
        if (result.status === "error") {
          setMessage({ kind: "error", text: result.message });
        } else {
          setMessage({ kind: "done", text: "QR yenilendi. Eski QR artık okutulamaz; tam ekran sayfasını da yenileyin." });
        }
      } catch {
        setMessage({ kind: "error", text: CONNECTION_ERROR });
      }
      setConfirming(false);
    });
  }

  return (
    <div className={styles.renew}>
      {confirming ? (
        <>
          <p className={styles.hint}>Eski QR çalışmayacak. Okutmakta olan varsa yeni QR&apos;ı okutması gerekir.</p>
          <div className={styles.inline}>
            <button type="button" onClick={renew} disabled={pending} className={styles.button}>
              {pending ? "Yenileniyor…" : "Evet, yenile"}
            </button>
            <button type="button" onClick={() => setConfirming(false)} disabled={pending} className={styles.secondaryButton}>
              Vazgeç
            </button>
          </div>
        </>
      ) : (
        <button type="button" onClick={() => setConfirming(true)} className={styles.secondaryButton}>
          QR&apos;ı yenile
        </button>
      )}
      {message ? (
        <p role={message.kind === "error" ? "alert" : "status"} className={message.kind === "error" ? styles.error : styles.done}>
          {message.text}
        </p>
      ) : null}
    </div>
  );
}
