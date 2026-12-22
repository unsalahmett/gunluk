import Link from "next/link";
import type { CSSProperties } from "react";
import type { PanelEntryRow } from "@/lib/records-query";
import { bodyPreview, kindShortLabel, participantName } from "@/lib/record-format";
import { KIND_GROUPS, type KindGroup, kindGroupOf } from "@/lib/records-filters";
import { squadColor, squadTint } from "@/lib/squad-color";
import Highlight from "./Highlight";
import EntryQuickRemove from "./EntryQuickRemove";
import RowImages from "./RowImages";
import styles from "./RecordsTable.module.css";

type Props = {
  rows: PanelEntryRow[];
  /** Detayı açık kayıt (?entry); yoksa null. */
  selectedId: string | null;
  /** Kaydın detay panelini açan adres (06 · GNL-3.1-T4): sayfa ve filtreler korunur, ?entry=<kayıt id> eklenir. */
  entryHref: (id: string) => string;
  /** İstanbul'da bugün (YYYY-MM-DD): gün başlıklarında "Bugün" / "Dün" yazmak için. */
  today: string;
  /** Üst çubuktaki aramanın ifadesi (?q); eşleşen yerler ad ve metinde vurgulanır. */
  query?: string | null;
  /** Görsel kaldırma izni (gunluk/entries_moderation/update): küçük resimlerde çarpı gösterilir. */
  canModerate?: boolean;
};

// Kayıt listesi (GNL-3.1-T3, AC3): katılımcı ve ekip, tür, metnin ilk 140 karakteri, saat.
// 21 Aralık: tablo yerine gün gün akış. Her gün kendi panelinde; başlıkta günün adı, kayıt sayısı ve o günün
// tür dağılımı (renkli şerit + sayılar). Satırda solda ekip renginde avatar ve türün küçük rozeti, ortada ad, ekip,
// tür ve metin, sağda saat; görseller ve hızlı kaldırma en sağda.
// Kayıtlar gün başlıklarıyla gruplanır (liste en yeni önce gelir, gruplar sırayı bozmaz).
// Satıra tıklanınca kayıt detay paneli açılır (GNL-3.1 AC5): metin bloğundaki bağlantı bütün satırı kaplar.
// 04 · GNL-8.2-T2: yayından kaldırılan kayıt (yalnız program ekibi görür) "Kaldırıldı" etiketiyle listelenir.

const dayKey = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Istanbul",
});
const dayTitle = new Intl.DateTimeFormat("tr-TR", {
  day: "numeric",
  month: "long",
  timeZone: "Europe/Istanbul",
});
const weekday = new Intl.DateTimeFormat("tr-TR", {
  weekday: "long",
  timeZone: "Europe/Istanbul",
});
const timeOnly = new Intl.DateTimeFormat("tr-TR", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Istanbul",
});
const fullDate = new Intl.DateTimeFormat("tr-TR", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Istanbul",
});

function initials(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean);
  return (
    (parts[0]?.[0] ?? "") +
    (parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "")
  ).toLocaleUpperCase("tr-TR");
}

/** Gün başlığı: büyük yazı ("Bugün", "Dün" ya da "18 Aralık") ve yanında küçük ek (tarih ya da gün adı). */
function groupLabel(key: string, today: string): { title: string; sub: string } {
  const date = new Date(`${key}T12:00:00Z`);
  const diff = Math.round(
    (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${key}T00:00:00Z`)) /
      86_400_000,
  );
  if (diff === 0) return { title: "Bugün", sub: dayTitle.format(date) };
  if (diff === 1) return { title: "Dün", sub: dayTitle.format(date) };
  return { title: dayTitle.format(date), sub: weekday.format(date) };
}

/** Türün küçük ikonu (avatar köşesindeki rozet için, 12x12). */
const KIND_MARK: Record<KindGroup, string> = {
  interaction: "M2 2.5h8v5H5l-3 2.5z",
  experience: "M6 1.5v2.5M6 8v2.5M1.5 6H4M8 6h2.5",
  work_done: "M2.5 6.2l2.3 2.3 4.7-5",
};

export default function RecordsTable({
  rows,
  selectedId,
  entryHref,
  today,
  query = null,
  canModerate = false,
}: Props) {
  // Satırları güne göre grupla (sıra korunur).
  const groups: { key: string; rows: PanelEntryRow[] }[] = [];
  for (const row of rows) {
    const key = dayKey.format(new Date(row.created_at));
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.rows.push(row);
    else groups.push({ key, rows: [row] });
  }

  let index = 0;
  return (
    <div className={styles.feed} aria-label="Kayıtlar listesi" role="region">
      {groups.map((group, g) => {
        const label = groupLabel(group.key, today);
        const headingId = `records-day-${group.key}`;
        // Günün tür dağılımı (yalnız bu sayfadaki kayıtlar).
        const mix = KIND_GROUPS.map((k) => ({
          kind: k,
          n: group.rows.filter((r) => kindGroupOf(r.kind) === k).length,
        })).filter((m) => m.n > 0);
        return (
          <section
            key={group.key}
            className={styles.day}
            aria-labelledby={headingId}
            style={{ "--g": Math.min(g, 6) } as CSSProperties}
          >
            <header className={styles.dayHead}>
              <h2 id={headingId} className={styles.dayTitle}>
                {label.title}
                <small>{label.sub}</small>
              </h2>
              <div className={styles.dayMeta}>
                <ul className={styles.dayKinds} aria-label="Bu günün türleri">
                  {mix.map((m) => (
                    <li key={m.kind} data-kind={m.kind} className={styles.dayKind}>
                      <b>{m.n}</b> {kindShortLabel(m.kind)}
                    </li>
                  ))}
                </ul>
                <span className={styles.dayCount}>
                  <b>{group.rows.length}</b> kayıt
                </span>
              </div>
              <span className={styles.dayBar} aria-hidden="true">
                {mix.map((m) => (
                  <i
                    key={m.kind}
                    data-kind={m.kind}
                    className={styles.dayBarPart}
                    style={{ "--w": m.n } as CSSProperties}
                  />
                ))}
              </span>
            </header>
            <ol className={styles.list}>
              {group.rows.map((row) => {
                const name = participantName(row);
                const selected = row.id === selectedId;
                const kind = kindGroupOf(row.kind);
                const n = index++;
                return (
                  <li
                    key={row.id}
                    className={
                      selected ? `${styles.row} ${styles.selected}` : styles.row
                    }
                    data-kind={kind}
                    data-removed={row.removed_at ? "" : undefined}
                    style={{ "--n": Math.min(n, 14) } as CSSProperties}
                  >
                    <span
                      className={styles.avatar}
                      aria-hidden="true"
                      style={
                        {
                          "--tint": squadTint(row.squad_name),
                          "--ring": row.squad_name
                            ? squadColor(row.squad_name)
                            : "var(--line)",
                        } as CSSProperties
                      }
                    >
                      <span className={styles.face}>
                        {initials(name)}
                      </span>
                      <span className={styles.mark}>
                        <svg width="10" height="10" viewBox="0 0 12 12">
                          <path
                            d={KIND_MARK[kind]}
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </span>
                    </span>

                    {/* Bağlantı bütün metin bloğunu sarar; ::after katmanı satırın tamamını tıklanır yapar. */}
                    <Link
                      href={entryHref(row.id)}
                      scroll={false}
                      className={styles.rowLink}
                      aria-current={selected ? "true" : undefined}
                    >
                      <span className={styles.meta}>
                        <b className={styles.name}>
                          <Highlight text={name} query={query} />
                        </b>
                        <span className={styles.squad}>
                          {row.squad_name ?? "Ekipsiz"}
                        </span>
                        <span className={styles.kind}>
                          {kindShortLabel(row.kind)}
                        </span>
                        <time
                          className={styles.time}
                          dateTime={row.created_at}
                          title={fullDate.format(new Date(row.created_at))}
                        >
                          {timeOnly.format(new Date(row.created_at))}
                        </time>
                      </span>
                      <span className={styles.excerpt}>
                        {row.removed_at ? (
                          <span className={styles.removed}>Kaldırıldı</span>
                        ) : null}
                        <Highlight text={bodyPreview(row)} query={query} />
                      </span>
                    </Link>

                    {/* Görseller ve hızlı kaldırma tıklama katmanının üstünde kendi işlerini görür. */}
                    <span className={styles.side}>
                      <RowImages images={row.images} canModerate={canModerate} />
                      {canModerate ? (
                        <EntryQuickRemove
                          entryId={row.id}
                          removed={row.removed_at !== null}
                          summary={`${name} · ${bodyPreview(row)}`}
                        />
                      ) : null}
                      <span className={styles.chev} aria-hidden="true">
                        <svg width="16" height="16" viewBox="0 0 16 16">
                          <path
                            d="M3 8h10M9 4l4 4-4 4"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="square"
                          />
                        </svg>
                      </span>
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
    </div>
  );
}
