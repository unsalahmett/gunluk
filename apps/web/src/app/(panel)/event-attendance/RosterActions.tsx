"use client";

import { useState, useTransition } from "react";
import type { ActionResult, AttendanceStatus } from "@/lib/event-attendance";
import { markAttendance, unmarkAttendance } from "./actions";
import styles from "./page.module.css";

// 03 · GNL-6.4-T2 · Katılımcı satırında elle işaretleme: Online, Mazeretli ya da işareti kaldır.
// QR ile "Katıldı" olan değiştirilemez (veritabanı da 55000 ile reddeder); işaretleyen veritabanında kaydedilir.

const CONNECTION_ERROR = "İşlem yapılamadı. Bağlantınızı kontrol edip tekrar deneyin.";

type Props = {
  eventId: number;
  userId: string;
  name: string;
  status: AttendanceStatus;
};

export default function RosterActions({ eventId, userId, name, status }: Props) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(action: () => Promise<ActionResult>) {
    setError(null);
    startTransition(async () => {
      try {
        const result = await action();
        if (result.status === "error") {
          setError(result.message);
        }
      } catch {
        setError(CONNECTION_ERROR);
      }
    });
  }

  if (status === "attended") {
    return <span className={styles.locked}>QR ile katıldı</span>;
  }

  return (
    <div className={styles.rowActions}>
      <button
        type="button"
        disabled={pending || status === "online"}
        onClick={() => run(() => markAttendance(eventId, userId, "online"))}
        aria-label={`${name}: Online işaretle`}
        className={styles.smallButton}
      >
        Online
      </button>
      <button
        type="button"
        disabled={pending || status === "excused"}
        onClick={() => run(() => markAttendance(eventId, userId, "excused"))}
        aria-label={`${name}: Mazeretli işaretle`}
        className={styles.smallButton}
      >
        Mazeretli
      </button>
      {status !== "absent" ? (
        <button
          type="button"
          disabled={pending}
          onClick={() => run(() => unmarkAttendance(eventId, userId))}
          aria-label={`${name}: işareti kaldır`}
          className={styles.smallButton}
        >
          İşareti kaldır
        </button>
      ) : null}
      {error ? (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      ) : null}
    </div>
  );
}
