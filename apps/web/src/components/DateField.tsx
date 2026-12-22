"use client";

import { useState } from "react";
import Icon from "./Icon";
import styles from "./DateField.module.css";

type Props = {
  label: string;
  /** YYYY-MM-DD ya da boş. Verilirse kontrollü çalışır (onChange ile). */
  value?: string;
  defaultValue?: string;
  onChange?: (iso: string) => void;
  /** Verilirse seçim bu adla forma gizli alan olarak (YYYY-MM-DD) yazılır. */
  name?: string;
  /** Kenarsız görünüm, simgesiz: çerçeveyi kapsayıcı çizer. */
  bare?: boolean;
};

const MASK_LENGTH = 10;

function fromIso(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : "";
}

function toIso(text: string): string | null {
  const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(text);
  if (!m) return null;
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  const valid = date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d;
  return valid ? `${m[3]}-${m[2]}-${m[1]}` : null;
}

// Biçimlendirmeli tarih alanı: yalnız rakam yazılır, noktalar kendiliğinden gelir (gg.aa.yyyy).
// Tamamlanıp geçerli olunca değer ISO tarih olarak iletilir; yarım yazı odaktan çıkınca eski değere döner.
export default function DateField({ label, value, defaultValue = "", onChange, name, bare = false }: Props) {
  const [inner, setInner] = useState(defaultValue);
  const iso = value ?? inner;
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? fromIso(iso);

  function commit(next: string) {
    setInner(next);
    setDraft(null);
    onChange?.(next);
  }

  function onInput(raw: string) {
    const digits = raw.replace(/\D/g, "").slice(0, 8);
    if (digits === "") {
      commit("");
      return;
    }
    const text = [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join(".");
    const parsed = text.length === MASK_LENGTH ? toIso(text) : null;
    if (parsed) commit(parsed);
    else setDraft(text);
  }

  return (
    <>
      {name ? <input type="hidden" name={name} value={iso} /> : null}
      <span className={bare ? `${styles.wrap} ${styles.bare}` : styles.wrap}>
        {bare ? null : <Icon name="calendar" size={16} />}
      <input
        type="text"
        className={styles.field}
        inputMode="numeric"
        autoComplete="off"
        placeholder="gg.aa.yyyy"
        maxLength={MASK_LENGTH}
        aria-label={label}
        aria-invalid={draft !== null && draft.length === MASK_LENGTH}
        value={shown}
        onChange={(event) => onInput(event.target.value)}
        onBlur={() => setDraft(null)}
      />
      </span>
    </>
  );
}
