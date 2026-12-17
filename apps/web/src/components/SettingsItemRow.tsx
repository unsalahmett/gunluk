"use client";

import { useId, useState } from "react";
import type { SettingsResult } from "@/app/(panel)/request-settings/actions";
import styles from "./SettingsItemRow.module.css";
import { useSettingsAction } from "./use-settings-action";

// GNL-8.1-T2 · Konu, alt konu ve grup satırı: ad, (varsa) sıra, kapat/aç. Kapalı kayıtlar soluk ve "Kapalı" yazılı.

type Props = {
  /** Erişilebilir ad ön eki: "Konu", "Alt konu", "Grup". */
  noun: string;
  name: string;
  isActive: boolean;
  /** Verilmezse sıra alanı gösterilmez (gruplar). */
  sortOrder?: number;
  onRename: (name: string) => Promise<SettingsResult>;
  onReorder?: (sortOrder: number) => Promise<SettingsResult>;
  onSetActive: (isActive: boolean) => Promise<SettingsResult>;
  /** Satıra eklenen ek denetimler (sorumlu grup seçimi vb.). */
  children?: React.ReactNode;
};

export default function SettingsItemRow({
  noun,
  name,
  isActive,
  sortOrder,
  onRename,
  onReorder,
  onSetActive,
  children,
}: Props) {
  const [nameValue, setNameValue] = useState(name);
  const [orderValue, setOrderValue] = useState(String(sortOrder ?? ""));
  const { pending, error, run } = useSettingsAction();

  const nameChanged = nameValue.trim() !== name;
  const orderChanged = sortOrder !== undefined && orderValue !== String(sortOrder);
  const errorId = useId();

  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    run(async () => {
      // Önce ad, başarılıysa sıra kaydedilir; ilk hatada durulur.
      if (nameChanged) {
        const renamed = await onRename(nameValue);
        if (renamed.status === "error") return renamed;
      }
      if (orderChanged && onReorder) {
        return onReorder(Number(orderValue));
      }
      return { status: "done" };
    });
  }

  return (
    <div className={isActive ? styles.row : `${styles.row} ${styles.closed}`}>
      <form onSubmit={save} className={styles.form} aria-describedby={error ? errorId : undefined}>
        <label className={styles.field}>
          <span className={styles.label}>{noun} adı</span>
          <input
            type="text"
            value={nameValue}
            maxLength={100}
            required
            disabled={pending}
            onChange={(e) => setNameValue(e.target.value)}
          />
        </label>
        {sortOrder !== undefined && (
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
              onChange={(e) => setOrderValue(e.target.value)}
            />
          </label>
        )}
        <button type="submit" disabled={pending || (!nameChanged && !orderChanged)}>
          {pending ? "Kaydediliyor…" : "Kaydet"}
        </button>
        {!isActive && <span className={styles.badge}>Kapalı</span>}
        <button type="button" disabled={pending} onClick={() => run(() => onSetActive(!isActive))}>
          {isActive ? "Kapat" : "Aç"}
        </button>
      </form>
      {children}
      {error && (
        <p id={errorId} role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </div>
  );
}
