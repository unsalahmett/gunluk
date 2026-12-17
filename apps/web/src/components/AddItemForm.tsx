"use client";

import { useState } from "react";
import type { SettingsResult } from "@/app/(panel)/request-settings/actions";
import styles from "./AddItemForm.module.css";
import { useSettingsAction } from "./use-settings-action";

// GNL-8.1-T2 · Konu, alt konu ve grup ekleme formu. defaultSortOrder verilirse sıra alanı da gösterilir.

type Props = {
  /** Düğme ve alan adı için: "Konu", "Alt konu", "Grup". */
  noun: string;
  defaultSortOrder?: number;
  onAdd: (name: string, sortOrder: number) => Promise<SettingsResult>;
};

export default function AddItemForm({ noun, defaultSortOrder, onAdd }: Props) {
  const [name, setName] = useState("");
  const [order, setOrder] = useState<string | null>(null);
  const { pending, error, run } = useSettingsAction();

  const orderValue = order ?? String(defaultSortOrder ?? 0);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    run(
      () => onAdd(name, Number(orderValue)),
      () => {
        setName("");
        setOrder(null);
      },
    );
  }

  return (
    <form onSubmit={submit} className={styles.form}>
      <label className={styles.field}>
        <span className={styles.label}>Yeni {noun.toLocaleLowerCase("tr")} adı</span>
        <input type="text" value={name} maxLength={100} required disabled={pending} onChange={(e) => setName(e.target.value)} />
      </label>
      {defaultSortOrder !== undefined && (
        <label className={styles.field}>
          <span className={styles.label}>Sıra</span>
          <input
            type="number"
            className={styles.order}
            value={orderValue}
            min={0}
            max={32767}
            step={1}
            required
            disabled={pending}
            onChange={(e) => setOrder(e.target.value)}
          />
        </label>
      )}
      <button type="submit" disabled={pending || name.trim() === ""}>
        {pending ? "Ekleniyor…" : `${noun} ekle`}
      </button>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </form>
  );
}
