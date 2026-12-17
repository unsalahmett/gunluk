"use client";

import Form from "next/form";
import { useEffect, useRef } from "react";
import Icon from "./Icon";
import styles from "./TopBar.module.css";

// Kayıtlarda arama; "/" tuşu kutuya odaklanır (yazı alanındayken çalışmaz).
export default function SearchBox() {
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement;
      if (event.key !== "/" || target.closest("input, textarea, select, [contenteditable]")) return;
      event.preventDefault();
      input.current?.focus();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    <Form action="/records" role="search" className={styles.search}>
      <Icon name="search" size={16} />
      <input ref={input} type="search" name="q" placeholder="Kayıtlarda ara" aria-label="Kayıtlarda ara" maxLength={200} />
      <kbd aria-hidden="true">/</kbd>
    </Form>
  );
}
