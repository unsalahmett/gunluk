import type { CSSProperties } from "react";
import styles from "./Ticker.module.css";

// Web paneli bileşen seti · Mekanik sayaç. Tamsayı 0'dan hedefe kademe kademe (steps) sayar; yalnız CSS
// (@property ile tamsayı animasyonu), JavaScript yok. Ekran okuyucu yalnız son değeri duyar.
// "Hareketi azalt" açıksa ya da tarayıcı @property desteklemiyorsa doğrudan son değer görünür.
export default function Ticker({ value, delay = 0 }: { value: number; delay?: number }) {
  return (
    <span className={styles.ticker}>
      <span aria-hidden="true" className={styles.num} style={{ "--to": value, animationDelay: `${delay}ms` } as CSSProperties} />
      <span className="sr-only">{value}</span>
    </span>
  );
}
