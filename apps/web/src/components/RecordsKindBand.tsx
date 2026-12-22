import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import Icon from "@/components/Icon";
import Ticker from "@/components/ui/Ticker";
import { kindLabel } from "@/lib/record-format";
import { KIND_GROUPS, type KindGroup } from "@/lib/records-filters";
import type { RecordsSummary } from "@/lib/records-summary";
import styles from "./RecordsKindBand.module.css";

type Props = {
  /** Tür özeti; okunamadıysa null (kartlar sayısız, yalnız geçiş bağlantısı olarak kalır). */
  summary: RecordsSummary | null;
  /** Seçili tür grubu; "Tümü" seçiliyse null. Birden çok tür seçiliyse "mixed" (hiçbir kart seçili görünmez). */
  selected: KindGroup | null | "mixed";
  /** "Tümü" kartının adresi (tür filtresi kalkar, diğer filtreler korunur). */
  allHref: string;
  /** Tür kartının adresi. */
  kindHref: (kind: KindGroup) => string;
};

// 21 Aralık · Kayıtlar ekranının üstündeki tür bandı: eski alt çizgili tür sekmelerinin yerine.
// Her kart hem özet (o türde kaç kayıt, toplamdaki payı) hem de tür süzgecidir; tıklayınca liste o türe süzülür,
// diğer filtreler korunur. Sayılar Genel bakıştaki gibi mekanik sayaçla (Ticker) gelir.
// Renkler tür renkleri (--kind-*); ilk kartta üç türün payını gösteren tek parça şerit var.

/** Tür ikonları (24x24, çizgi): Etkileşim konuşma balonu, Deneyim kıvılcım, Yapılan iş onay kutusu. */
const KIND_PATHS: Record<KindGroup, string> = {
  interaction: "M4 5h16v11H9l-5 4zM8 9h8M8 12h5",
  experience: "M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M18 6l-2.5 2.5M8.5 15.5L6 18",
  work_done: "M4 4h16v16H4zM8 12l3 3 5-6",
};

function KindIcon({ kind }: { kind: KindGroup }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={KIND_PATHS[kind]} />
    </svg>
  );
}

const percent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

export default function RecordsKindBand({ summary, selected, allHref, kindHref }: Props) {
  const total = summary?.total ?? 0;
  return (
    <nav className={styles.band} aria-label="Kayıt türü">
      <Card
        i={0}
        href={allHref}
        current={selected === null}
        tone="all"
        icon={<Icon name="records" size={18} />}
        label="Tüm kayıtlar"
        value={summary ? summary.total : null}
        foot={
          summary ? (
            summary.today > 0 ? (
              <span className={styles.today}>+{summary.today.toLocaleString("tr-TR")} bugün</span>
            ) : (
              <span>Bugün henüz kayıt yok</span>
            )
          ) : null
        }
      >
        {summary && total > 0 ? (
          // Üç türün toplamdaki payı: tek parça şerit.
          <span className={styles.mix} aria-hidden="true">
            {KIND_GROUPS.map((k) => (
              <i key={k} data-kind={k} style={{ "--w": summary.byKind[k] / total } as CSSProperties} />
            ))}
          </span>
        ) : (
          <span className={styles.meter} aria-hidden="true" />
        )}
      </Card>
      {KIND_GROUPS.map((k, idx) => {
        const n = summary?.byKind[k] ?? 0;
        const share = percent(n, total);
        return (
          <Card
            key={k}
            i={idx + 1}
            href={kindHref(k)}
            current={selected === k}
            tone={k}
            icon={<KindIcon kind={k} />}
            label={kindLabel(k)}
            value={summary ? n : null}
            foot={summary ? <span>Toplamın %{share}&apos;i</span> : null}
          >
            <span className={styles.meter} aria-hidden="true">
              <i style={{ "--w": share / 100 } as CSSProperties} />
            </span>
          </Card>
        );
      })}
    </nav>
  );
}

function Card({
  i,
  href,
  current,
  tone,
  icon,
  label,
  value,
  foot,
  children,
}: {
  i: number;
  href: string;
  current: boolean;
  tone: KindGroup | "all";
  icon: ReactNode;
  label: string;
  value: number | null;
  foot: ReactNode;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      scroll={false}
      className={styles.card}
      data-tone={tone}
      aria-current={current ? "page" : undefined}
      style={{ "--i": i } as CSSProperties}
    >
      <span className={styles.head}>
        <span className={styles.tile}>{icon}</span>
        <span className={styles.label}>{label}</span>
        <span className={styles.check} aria-hidden="true">
          <svg width="12" height="12" viewBox="0 0 12 12">
            <path d="M2.5 6.2l2.3 2.3 4.7-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </span>
      <span className={styles.value}>
        {value === null ? (
          <span className={styles.na}>—</span>
        ) : (
          <>
            <strong>
              <Ticker value={value} delay={200 + i * 70} />
            </strong>
            <span className={styles.unit}>kayıt</span>
          </>
        )}
      </span>
      {children}
      <span className={styles.foot}>{foot}</span>
    </Link>
  );
}
