"use client";

import { useEffect, useState } from "react";
import styles from "./AuthShell.module.css";

// Alt yazıdaki değişen kelime: daktilo gibi silinip yeniden yazılır. Genişlik sabit değil,
// kelime ne kadar uzunsa o kadar yer kaplar; ardından gelen "yazar." boşluksuz akar.
// Sunucu ilk kelimeyi tam basar; "Hareketi azalt" açıksa kelime hiç değişmez.

const TYPE_MS = 70;
const ERASE_MS = 40;
const HOLD_MS = 2200;
const GAP_MS = 300;

export default function TypedWord({ words }: { words: string[] }) {
  const [index, setIndex] = useState(0);
  const [length, setLength] = useState(words[0].length);
  const [erasing, setErasing] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const word = words[index];
    let delay: number;
    let next: () => void;

    if (!erasing && length === word.length) {
      delay = HOLD_MS;
      next = () => setErasing(true);
    } else if (erasing && length > 0) {
      delay = ERASE_MS;
      next = () => setLength((l) => l - 1);
    } else if (erasing) {
      delay = GAP_MS;
      next = () => {
        setErasing(false);
        setIndex((i) => (i + 1) % words.length);
      };
    } else {
      delay = TYPE_MS;
      next = () => setLength((l) => l + 1);
    }

    const t = window.setTimeout(next, delay);
    return () => window.clearTimeout(t);
  }, [words, index, length, erasing]);

  // Harf bölmede "â" gibi birleşik karakterler bozulmasın diye Array.from.
  const shown = Array.from(words[index]).slice(0, length).join("");

  return (
    <span className={styles.typed}>
      <span aria-hidden="true">{shown}</span>
      <span className={styles.caret} aria-hidden="true" />
      <span className="sr-only">{`${words[0]} `}</span>
    </span>
  );
}
