import Link from "next/link";
import type { CSSProperties } from "react";
import type { EntryDetail } from "@/lib/entry-detail-query";
import { formatRecordDate, kindLabel } from "@/lib/record-format";
import { squadColor, squadTint } from "@/lib/squad-color";
import EntryImageGallery from "./EntryImageGallery";
import EntryModeration from "./EntryModeration";
import styles from "./EntryDetailPanel.module.css";

type Props = {
  /** null: kayıt bulunamadı (erişim yok ya da kayıt yok). */
  entry: EntryDetail | null;
  /** Paneli kapatan adres: sayfadaki diğer seçimler korunur, yalnız ?entry kalkar. */
  closeHref: string;
  /** 04 · GNL-8.2-T2: "Yayından kaldır" ve "Geri al" yalnız kaldırma izni olana (program ekibi) gösterilir.
   *  Görsel kaldırma (çarpı) da aynı izne bağlıdır. */
  canModerate?: boolean;
};

function initials(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "")).toLocaleUpperCase("tr-TR");
}

const IST = "Europe/Istanbul";
const dayFmt = new Intl.DateTimeFormat("tr-TR", { day: "numeric", timeZone: IST });
const monthFmt = new Intl.DateTimeFormat("tr-TR", { month: "long", year: "numeric", timeZone: IST });
const weekdayFmt = new Intl.DateTimeFormat("tr-TR", { weekday: "long", timeZone: IST });
const timeFmt = new Intl.DateTimeFormat("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: IST });
const ymdFmt = new Intl.DateTimeFormat("en-CA", { timeZone: IST });

/** İstanbul takvimine göre "Bugün", "Dün", "3 gün önce"; 30 günden eskiyse null. */
function relativeDay(date: Date): string | null {
  const day = (d: Date) => Date.parse(ymdFmt.format(d));
  const diff = Math.round((day(new Date()) - day(date)) / 86_400_000);
  if (diff <= 0) return "Bugün";
  if (diff === 1) return "Dün";
  return diff < 30 ? `${diff} gün önce` : null;
}

// 06 · GNL-3.1-T4 · Kayıt detay paneli (AC5): tam metin ve kayda ait tüm görseller, sağdan açılan panelde.
// Adresteki ?entry=<kayıt id> ile açılır; kayıt listesi (/records) ve katılım sayfasındaki kayıt geçmişi
// (/attendance) aynı paneli kullanır. Sıra: kim · ne zaman · ne yazdı · görseller · kayıt işlemleri.
export default function EntryDetailPanel({ entry, closeHref, canModerate = false }: Props) {
  const name = entry ? `${entry.userName} ${entry.userSurname}`.trim() || "Adı girilmemiş katılımcı" : "Kayıt bulunamadı";
  const liveImages = entry ? entry.images.filter((i) => i.removal === null).length : 0;

  return (
    <div className={styles.layer}>
      {/* Panelin dışına tıklamak da kapatır; klavye ve ekran okuyucu için asıl kapatma "Kapat" bağlantısı. */}
      <Link href={closeHref} scroll={false} className={styles.backdrop} aria-hidden tabIndex={-1} />
      <aside className={styles.panel} role="dialog" aria-modal="false" aria-labelledby="entry-detail-title">
        <header className={styles.header}>
          {entry && (
            <span
              className={styles.avatar}
              style={{ "--tint": squadTint(entry.squadName) } as CSSProperties}
              aria-hidden="true"
            >
              {initials(name)}
            </span>
          )}
          <div className={styles.who}>
            <h2 id="entry-detail-title" className={styles.title}>
              {name}
            </h2>
            {entry && (
              <p className={styles.squad} style={{ "--ring": squadColor(entry.squadName ?? "") } as CSSProperties}>
                {entry.squadName ?? "Ekipsiz"}
              </p>
            )}
          </div>
          <Link href={closeHref} scroll={false} className={styles.close} aria-label="Paneli kapat">
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
              <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
            </svg>
          </Link>
        </header>

        {entry ? (
          <>
            <div className={styles.content}>
              {entry.removal ? (
                <div className={styles.removed} role="status">
                  <p className={styles.removedTitle}>
                    <span className={styles.removedBadge}>Yayından kaldırıldı</span>
                    <time dateTime={entry.removal.at}>{formatRecordDate(entry.removal.at)}</time>
                  </p>
                  {entry.removal.reason ? <p className={styles.removedReason}>{entry.removal.reason}</p> : null}
                </div>
              ) : null}

              <dl className={styles.meta}>
                <div>
                  <dt>Tür</dt>
                  <dd>
                    <span className={`${styles.kind} ${styles[`kind_${entry.kind}`] ?? ""}`}>{kindLabel(entry.kind)}</span>
                  </dd>
                </div>
                <div>
                  <dt>Tarih</dt>
                  <dd>
                    <EntryDate createdAt={entry.createdAt} />
                  </dd>
                </div>
                <div>
                  <dt>Görsel</dt>
                  <dd>{liveImages === 0 ? <span className={styles.none}>Yok</span> : liveImages}</dd>
                </div>
              </dl>

              <section className={`${styles.text} ${entry.removal ? styles.textRemoved : ""}`} aria-labelledby="entry-text-title">
                <h3 id="entry-text-title" className={styles.label}>
                  Kayıt metni
                </h3>
                <p className={styles.body}>{entry.body}</p>
              </section>

              <EntryImageGallery images={entry.images} canModerate={canModerate} />
            </div>

            {canModerate ? (
              <section className={styles.moderation} aria-labelledby="entry-moderation-title">
                <div className={styles.moderationText}>
                  <h3 id="entry-moderation-title">Kayıt işlemleri</h3>
                  <p>Kaydın tamamını programdakilerden gizler. Görselleri tek tek kaldırmak için görselin çarpısını kullanın.</p>
                </div>
                {/* key: durum değişince form sıfırdan açılır (gerekçe kutusu kapanır). */}
                <EntryModeration key={entry.removal ? "removed" : "live"} entryId={entry.id} removed={entry.removal !== null} />
              </section>
            ) : null}
          </>
        ) : (
          <div className={styles.empty}>
            <p className={styles.emptyTitle}>Kayıt açılamadı</p>
            <p>Bu kayıt silinmiş ya da görme izniniz yok.</p>
          </div>
        )}
      </aside>
    </div>
  );
}

/** "18 Aralık 2026 Cuma, 17:35" ve yakınsa göreli gün ("3 gün önce"). */
function EntryDate({ createdAt }: { createdAt: string }) {
  const date = new Date(createdAt);
  const relative = relativeDay(date);
  return (
    <>
      <time dateTime={createdAt}>
        {dayFmt.format(date)} {monthFmt.format(date)} {weekdayFmt.format(date)}, {timeFmt.format(date)}
      </time>
      {relative ? <span className={styles.relative}>{relative}</span> : null}
    </>
  );
}
