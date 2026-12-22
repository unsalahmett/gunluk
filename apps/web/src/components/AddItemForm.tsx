"use client";

import { useState } from "react";
import type { SettingsResult } from "@/app/(panel)/request-settings/actions";
import styles from "./AddItemForm.module.css";
import { useSettingsAction } from "./use-settings-action";

// GNL-8.1-T2 · Konu, alt konu ve grup ekleme. 21 Aralık: tek satırlık "+ ekle" alanı; yazınca Ekle düğmesi etkinleşir.
// Sıra verilirse en sona eklenir (defaultSortOrder); sırayı sonradan satırdaki # rozetinden değiştirmek yeterli.

type Props = {
  /** Düğme ve alan adı için: "Konu", "Alt konu", "Grup". */
  noun: string;
  defaultSortOrder?: number;
  onAdd: (name: string, sortOrder: number) => Promise<SettingsResult>;
  /** Küçük hâl (alt konular). */
  compact?: boolean;
};

export default function AddItemForm({ noun, defaultSortOrder, onAdd, compact = false }: Props) {
  const [name, setName] = useState("");
  const { pending, error, run } = useSettingsAction();
  const lower = noun.toLocaleLowerCase("tr");

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    run(
      () => onAdd(name, defaultSortOrder ?? 0),
      () => setName(""),
    );
  }

  return (
    <form onSubmit={submit} className={compact ? `${styles.form} ${styles.compact}` : styles.form}>
      <label className={styles.field}>
        <span className={styles.plus} aria-hidden="true">
          +
        </span>
        <span className={styles.srOnly}>Yeni {lower} adı</span>
        <input
          type="text"
          value={name}
          maxLength={100}
          required
          disabled={pending}
          placeholder={`Yeni ${lower} ekle`}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <button type="submit" disabled={pending || name.trim() === ""}>
        {pending ? "Ekleniyor…" : "Ekle"}
      </button>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </form>
  );
}
