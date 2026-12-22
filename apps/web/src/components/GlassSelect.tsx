"use client";

import { useEffect, useId, useRef, useState } from "react";
import styles from "./GlassSelect.module.css";

export type GlassOption = { value: string; label: string };

type Props = {
  /** Ekran okuyucu adı (kutunun üstündeki görünür etiketle aynı). */
  label: string;
  options: GlassOption[];
  /** Verilirse kontrollü çalışır (onChange ile); verilmezse defaultValue ile kendi seçimini tutar. */
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  /** Verilirse seçim bu adla forma gizli alan olarak yazılır (native select gibi). */
  name?: string;
  /** Kenarsız görünüm: çerçeveyi kapsayıcı çizer (ör. kayıt arama panelinin hücreleri). */
  bare?: boolean;
};

// Native <select> yerine cam görünümlü seçim listesi. Klavye: Aşağı/Yukarı, Enter/Boşluk, Esc, Home/End.
export default function GlassSelect({ label, options, value, defaultValue, onChange, name, bare = false }: Props) {
  const [inner, setInner] = useState(defaultValue ?? options[0]?.value ?? "");
  const current = value ?? inner;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const listId = useId();

  const selectedIndex = Math.max(0, options.findIndex((o) => o.value === current));

  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  function openList() {
    setActive(selectedIndex);
    setOpen(true);
  }

  function choose(index: number) {
    const next = options[index];
    if (!next) return;
    setInner(next.value);
    onChange?.(next.value);
    setOpen(false);
  }

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === "Escape") {
      setOpen(false);
      return;
    }
    if (event.key === "Tab") {
      setOpen(false);
      return;
    }
    if (["ArrowDown", "ArrowUp", "Enter", " ", "Home", "End"].includes(event.key)) {
      event.preventDefault();
    } else {
      return;
    }
    if (!open) {
      openList();
      return;
    }
    if (event.key === "ArrowDown") setActive((i) => Math.min(options.length - 1, i + 1));
    else if (event.key === "ArrowUp") setActive((i) => Math.max(0, i - 1));
    else if (event.key === "Home") setActive(0);
    else if (event.key === "End") setActive(options.length - 1);
    else choose(active);
  }

  return (
    <div className={bare ? `${styles.root} ${styles.bare}` : styles.root} ref={root} data-chosen={current !== (options[0]?.value ?? "") || undefined}>
      {name ? <input type="hidden" name={name} value={current} /> : null}
      <button
        type="button"
        className={styles.trigger}
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onKeyDown}
      >
        <span className={styles.text}>{options[selectedIndex]?.label ?? ""}</span>
        <svg className={styles.chevron} viewBox="0 0 12 12" aria-hidden="true">
          <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open ? (
        <ul id={listId} className={styles.list} role="listbox" aria-label={label}>
          {options.map((option, index) => (
            <li
              key={option.value}
              role="option"
              aria-selected={option.value === current}
              data-active={index === active || undefined}
              onPointerEnter={() => setActive(index)}
              onClick={() => choose(index)}
            >
              {option.label}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
