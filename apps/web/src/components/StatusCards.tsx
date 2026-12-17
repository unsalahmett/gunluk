import Link from "next/link";
import type { RequestFilters } from "@/lib/request-filters";
import type { PanelRequestRow } from "@/lib/requests-query";
import { inboxHref } from "./RequestTabs";
import styles from "./StatusCards.module.css";

const CARDS = [
  { code: "open", label: "Açık" },
  { code: "claimed", label: "Üstlenildi" },
  { code: "answered", label: "Yanıtlandı" },
  { code: "closed", label: "Kapandı" },
] as const;

// Durum sayaçları: görünen taleplerin duruma göre sayısı. Karta basınca "Tümü" sekmesinde o duruma süzülür;
// seçili kartın üstüne tekrar basınca süzme kalkar. Sayılar RLS'e göre kişinin görebildiği taleplerdir.
export default function StatusCards({ requests, filters }: { requests: PanelRequestRow[]; filters: RequestFilters }) {
  return (
    <ul className={styles.cards} aria-label="Durum sayaçları">
      {CARDS.map((card) => {
        const active = filters.status === card.code;
        return (
          <li key={card.code}>
            <Link
              href={inboxHref("all", { ...filters, status: active ? null : card.code })}
              className={`glass ${active ? styles.active : ""}`}
              aria-current={active ? "true" : undefined}
            >
              <strong>{requests.filter((r) => r.status === card.code).length}</strong>
              <span>{card.label}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
