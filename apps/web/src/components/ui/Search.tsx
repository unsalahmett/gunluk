"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import Icon from "../Icon";
import styles from "./Search.module.css";

type Props = {
  /** Kutudaki silik metin. */
  placeholder: string;
  /** Ekran okuyucu adı. */
  label: string;
  /** Arama varken sağda görünen sonuç yazısı, ör. "3 sonuç". */
  resultText?: string;
  maxLength?: number;
  /** Kartın dışında tek başına duruyorsa çerçeveli kutu olarak çizilir. Kart içinde (varsayılan) şerit olarak durur. */
  framed?: boolean;
};

const DEBOUNCE_MS = 300;

// Web panelinin TEK arama bileşeni (her liste sayfası bunu kullanır). KURAL (21 Aralık): panelde her arama bu sade
// görünümdedir (ince kenar, büyüteç, "/" kısayolu, ayrı "Ara" düğmesi yok); yeni arama için ayrı input yazılmaz. Kart içinde tablonun hemen üstünde şerit olarak,
// kart dışında `framed` ile kutu olarak durur.
// Yazdıkça (300 ms bekleyip) adresteki ?q= güncellenir, liste sunucuda yeniden hazırlanır, sayfa yenilenmez.
// Adresteki diğer parametreler (ör. durum) korunur; sayfa numarası sıfırlanır. Enter beklemeden arar,
// Esc ve × aramayı kaldırır, "/" tuşu kutuya odaklanır (yazı alanındayken çalışmaz).
export default function TableSearch({
  placeholder,
  label,
  resultText,
  maxLength = 100,
  framed = false,
}: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const [pending, startTransition] = useTransition();
  const current = params.get("q") ?? "";
  const [value, setValue] = useState(current);
  const [seen, setSeen] = useState(current);

  // Adresteki arama başka yoldan değişince (ör. "Bütün talepleri göster") kutu da güncellenir.
  if (seen !== current) {
    setSeen(current);
    setValue(current);
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement;
      if (
        event.key !== "/" ||
        target.closest("input, textarea, select, [contenteditable]")
      )
        return;
      event.preventDefault();
      input.current?.focus();
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.clearTimeout(timer.current);
    };
  }, []);

  function search(text: string) {
    window.clearTimeout(timer.current);
    const q = text.trim();
    if (q === current.trim()) return;
    const next = new URLSearchParams(params.toString());
    next.delete("page");
    if (q) next.set("q", q);
    else next.delete("q");
    const query = next.toString();
    startTransition(() => {
      router.replace(query ? `${pathname}?${query}` : pathname, {
        scroll: false,
      });
    });
  }

  function onChange(text: string) {
    setValue(text);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => search(text), DEBOUNCE_MS);
  }

  function clear() {
    setValue("");
    search("");
    input.current?.focus();
  }

  return (
    <form
      role="search"
      className={styles.search}
      data-active={current ? "" : undefined}
      data-framed={framed ? "" : undefined}
      aria-busy={pending}
      onSubmit={(event) => {
        event.preventDefault();
        search(value);
      }}
    >
      <label className={styles.field}>
        <Icon name="search" size={18} />
        <input
          ref={input}
          type="search"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape" && value) {
              event.preventDefault();
              clear();
            }
          }}
          placeholder={placeholder}
          aria-label={label}
          maxLength={maxLength}
          autoComplete="off"
        />
        <span className={styles.end}>
          {pending ? (
            <span className={styles.status}>Aranıyor…</span>
          ) : current && resultText ? (
            <span className={styles.status} role="status">
              {resultText}
            </span>
          ) : null}
          {value ? (
            <button
              type="button"
              className={styles.clear}
              onClick={clear}
              aria-label="Aramayı temizle"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 14 14"
                aria-hidden="true"
              >
                <path
                  d="M3 3l8 8M11 3l-8 8"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="square"
                />
              </svg>
            </button>
          ) : (
            <kbd aria-hidden="true">/</kbd>
          )}
        </span>
      </label>
    </form>
  );
}
