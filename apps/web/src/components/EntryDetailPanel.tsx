import Link from "next/link";
import type { EntryDetail } from "@/lib/entry-detail-query";
import { formatRecordDate, kindLabel } from "@/lib/record-format";
import EntryModeration from "./EntryModeration";
import styles from "./EntryDetailPanel.module.css";

type Props = {
  /** null: kayıt bulunamadı (erişim yok ya da kayıt yok). */
  entry: EntryDetail | null;
  /** Paneli kapatan adres: sayfadaki diğer seçimler korunur, yalnız ?entry kalkar. */
  closeHref: string;
  /** 04 · GNL-8.2-T2: "Yayından kaldır" ve "Geri al" yalnız kaldırma izni olana (program ekibi) gösterilir. */
  canModerate?: boolean;
};

// 06 · GNL-3.1-T4 · Kayıt detay paneli (AC5): tam metin ve kayda ait tüm görseller, sağdan açılan panelde.
// Adresteki ?entry=<kayıt id> ile açılır; kayıt listesi (/records) ve katılım sayfasındaki kayıt geçmişi
// (/attendance) aynı paneli kullanır.
export default function EntryDetailPanel({ entry, closeHref, canModerate = false }: Props) {
  const title = entry ? `${entry.userName} ${entry.userSurname}`.trim() : "Kayıt bulunamadı";

  return (
    <div className={styles.layer}>
      {/* Panelin dışına tıklamak da kapatır; klavye ve ekran okuyucu için asıl kapatma "Kapat" bağlantısı. */}
      <Link href={closeHref} scroll={false} className={styles.backdrop} aria-hidden tabIndex={-1} />
      <aside className={styles.panel} role="dialog" aria-modal="false" aria-labelledby="entry-detail-title">
        <div className={styles.header}>
          <h2 id="entry-detail-title" className={styles.title}>
            {title}
          </h2>
          <Link href={closeHref} scroll={false} className={styles.close}>
            Kapat
          </Link>
        </div>

        {entry ? (
          <>
            {entry.removal ? (
              <div className={styles.removed}>
                <p className={styles.removedTitle}>
                  <span className={styles.removedBadge}>Kaldırıldı</span>{" "}
                  <time dateTime={entry.removal.at}>{formatRecordDate(entry.removal.at)}</time>
                </p>
                {entry.removal.reason ? <p className={styles.removedReason}>Gerekçe: {entry.removal.reason}</p> : null}
              </div>
            ) : null}

            <dl className={styles.meta}>
              <div>
                <dt>Ekip</dt>
                <dd>{entry.squadName ?? "—"}</dd>
              </div>
              <div>
                <dt>Tür</dt>
                <dd>{kindLabel(entry.kind)}</dd>
              </div>
              <div>
                <dt>Tarih</dt>
                <dd>
                  <time dateTime={entry.createdAt}>{formatRecordDate(entry.createdAt)}</time>
                </dd>
              </div>
            </dl>

            <p className={styles.body}>{entry.body}</p>

            {entry.images.length > 0 ? (
              <ul className={styles.images} aria-label={`${entry.images.length} görsel`}>
                {entry.images.map((image, i) => (
                  <li key={image.id}>
                    {/* İmzalı URL 1 saat geçerli ve her açılışta değişir; Next görsel önbelleğine alınmaz. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={image.url}
                      alt={`Kayıt görseli ${i + 1} / ${entry.images.length}`}
                      loading="lazy"
                      className={styles.image}
                    />
                  </li>
                ))}
              </ul>
            ) : null}

            {canModerate ? (
              <div className={styles.moderation}>
                {/* key: durum değişince form sıfırdan açılır (gerekçe kutusu kapanır). */}
                <EntryModeration key={entry.removal ? "removed" : "live"} entryId={entry.id} removed={entry.removal !== null} />
              </div>
            ) : null}
          </>
        ) : (
          <p className={styles.empty}>Bu kayıt silinmiş ya da görme iznin yok.</p>
        )}
      </aside>
    </div>
  );
}
