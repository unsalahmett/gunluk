"use client";

import { useId, useState } from "react";
import type { SettingsResult } from "@/app/(panel)/request-settings/actions";
import styles from "./SettingsItemRow.module.css";
import { useSettingsAction } from "./use-settings-action";

// GNL-8.1-T2 · Konu, alt konu ve grup satırı. 21 Aralık: yerinde düzenleme. Ad ve sıra düz metin gibi görünür,
// üzerine gelince/odaklanınca alan belirir; değişiklik olunca "Kaydet" ve "Vazgeç" çıkar (Enter kaydeder, Esc geri alır).
// Kapat/aç sağdaki anahtarla; kapalı satır soluk ve "Kapalı" yazılı (renk tek başına yeterli değil).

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
  /** Satır içinde, adın sağında duran ek denetimler (sorumlu grup seçimi vb.). */
  extra?: React.ReactNode;
  /** Satırın altında açılan içerik (alt konular, üyeler). */
  children?: React.ReactNode;
  /** Küçük satır (alt konular). */
  compact?: boolean;
};

export default function SettingsItemRow({
  noun,
  name,
  isActive,
  sortOrder,
  onRename,
  onReorder,
  onSetActive,
  extra,
  children,
  compact = false,
}: Props) {
  const [nameValue, setNameValue] = useState(name);
  const [orderValue, setOrderValue] = useState(String(sortOrder ?? ""));
  const { pending, error, run } = useSettingsAction();

  const nameChanged = nameValue.trim() !== name;
  const orderChanged = sortOrder !== undefined && orderValue !== String(sortOrder);
  const dirty = nameChanged || orderChanged;
  const errorId = useId();

  function reset() {
    setNameValue(name);
    setOrderValue(String(sortOrder ?? ""));
  }

  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dirty) return;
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

  const cls = [styles.row, compact ? styles.compact : "", isActive ? "" : styles.closed].filter(Boolean).join(" ");

  return (
    <div className={cls}>
      <div className={styles.line}>
        <form
          onSubmit={save}
          onKeyDown={(e) => e.key === "Escape" && reset()}
          className={styles.form}
          aria-describedby={error ? errorId : undefined}
          data-dirty={dirty || undefined}
        >
          {sortOrder !== undefined && (
            <label className={styles.orderField} title="Sıra">
              <span className={styles.srOnly}>{noun} sırası</span>
              <span aria-hidden="true">#</span>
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
          <label className={styles.nameField}>
            <span className={styles.srOnly}>{noun} adı</span>
            <input
              type="text"
              className={styles.name}
              value={nameValue}
              maxLength={100}
              required
              disabled={pending}
              onChange={(e) => setNameValue(e.target.value)}
            />
          </label>
          {!isActive && <span className={styles.badge}>Kapalı</span>}
          {dirty && (
            <span className={styles.edit}>
              <button type="submit" className={styles.save} disabled={pending}>
                {pending ? "Kaydediliyor…" : "Kaydet"}
              </button>
              <button type="button" className={styles.cancel} disabled={pending} onClick={reset}>
                Vazgeç
              </button>
            </span>
          )}
        </form>

        {extra}

        <button
          type="button"
          role="switch"
          aria-checked={isActive}
          aria-label={`${noun}: ${name} ${isActive ? "açık, kapatmak için bas" : "kapalı, açmak için bas"}`}
          className={styles.switch}
          disabled={pending}
          onClick={() => run(() => onSetActive(!isActive))}
        >
          <span className={styles.knob} />
        </button>
      </div>

      {error && (
        <p id={errorId} role="alert" className={styles.error}>
          {error}
        </p>
      )}
      {children}
    </div>
  );
}
