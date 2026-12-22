import { Fragment } from "react";
import styles from "./Highlight.module.css";

// Arama vurgusu: metinde aranan ifadenin geçtiği yerleri <mark> ile çerçeveler.
// Eşleşme kuralı veritabanındakiyle aynıdır (gunluk.search_panel_entries, gunluk.tr_fold): ifadenin tamamı,
// Türkçe harfler tek biçime indirilerek, büyük/küçük harf ayrımı olmadan aranır. Katlama harf harf yapılır ve
// uzunluğu değiştirmez; böylece katlanmış metindeki konum özgün metindeki konumla aynıdır.

const TR_FOLD: Record<string, string> = { İ: "i", I: "i", ı: "i", Ş: "ş", Ç: "ç", Ğ: "ğ", Ö: "ö", Ü: "ü" };

function fold(text: string): string {
  let out = "";
  for (const ch of text) {
    const mapped = TR_FOLD[ch] ?? ch.toLowerCase();
    // Tek harfi birden çok harfe açan küçültmelerde (nadir) konum kaymasın diye harf olduğu gibi kalır.
    out += mapped.length === ch.length ? mapped : ch;
  }
  return out;
}

type Props = { text: string; query: string | null };

export default function Highlight({ text, query }: Props) {
  const needle = fold((query ?? "").trim());
  if (!needle) return <>{text}</>;
  const hay = fold(text);
  const parts: React.ReactNode[] = [];
  let from = 0;
  let at = hay.indexOf(needle);
  while (at !== -1) {
    if (at > from) parts.push(<Fragment key={`t${from}`}>{text.slice(from, at)}</Fragment>);
    parts.push(
      <mark key={`m${at}`} className={styles.mark}>
        {text.slice(at, at + needle.length)}
      </mark>,
    );
    from = at + needle.length;
    at = hay.indexOf(needle, from);
  }
  if (from === 0) return <>{text}</>;
  if (from < text.length) parts.push(<Fragment key={`t${from}`}>{text.slice(from)}</Fragment>);
  return <>{parts}</>;
}
