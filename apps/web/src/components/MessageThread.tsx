import AttachmentList from "@/components/AttachmentList";
import ResolutionButton from "@/components/ResolutionButton";
import { formatRecordDate } from "@/lib/record-format";
import type { MessageItem } from "@/lib/request-detail-query";
import styles from "./MessageThread.module.css";

// Talebin yazışma geçmişi, eskiden yeniye (GNL-3.7-T1, AC1).
// Sorumluya her mesajın altında "Çözüm olarak işaretle" düğmesi; çözüm mesajında işaretleyen ve zaman (GNL-3.8-T1).
export default function MessageThread({
  messages,
  canMarkResolution,
}: {
  messages: MessageItem[];
  canMarkResolution: boolean;
}) {
  if (messages.length === 0) {
    return <p>Henüz yazışma yok.</p>;
  }

  return (
    <ol className={styles.thread}>
      {messages.map((message) => (
        <li key={message.id} className={message.isResolution ? styles.resolution : styles.message}>
          <span className={styles.avatar} aria-hidden="true">
            {message.senderName.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toLocaleUpperCase("tr-TR")}
          </span>
          <div className={styles.content}>
          <div className={styles.meta}>
            <strong>{message.senderName}</strong> <span className={styles.role}>{message.senderRole}</span> ·{" "}
            <time dateTime={message.createdAt}>{formatRecordDate(message.createdAt)}</time>
            {message.editedAt ? <span className={styles.role}> · düzenlendi</span> : null}
            {message.isResolution ? <span className={styles.badge}>Çözüm</span> : null}
          </div>
          <p className={styles.body}>{message.body}</p>
          {message.attachments.length > 0 ? <AttachmentList items={message.attachments} /> : null}
          {message.isResolution && message.resolvedAt ? (
            <p className={styles.resolvedBy}>
              Çözüm olarak işaretleyen: {message.resolvedByName ?? "—"} ·{" "}
              <time dateTime={message.resolvedAt}>{formatRecordDate(message.resolvedAt)}</time>
            </p>
          ) : null}
          {canMarkResolution && !message.isResolution ? <ResolutionButton messageId={message.id} /> : null}
          </div>
        </li>
      ))}
    </ol>
  );
}
