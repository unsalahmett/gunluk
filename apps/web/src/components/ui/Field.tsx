import type { ReactNode } from "react";
import styles from "./Field.module.css";

// Web paneli bileşen seti · Form alanı kabuğu: etiket, alan, ipucu ya da hata.
// Girdinin kendisi çağıran tarafından verilir (children); `Field.inputClass` ile aynı görünümü alır.
type FieldProps = {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  aside?: ReactNode;
  children: ReactNode;
};

export default function Field({ id, label, hint, error, aside, children }: FieldProps) {
  return (
    <div className={styles.field}>
      <div className={styles.top}>
        <label htmlFor={id} className={styles.label}>
          {label}
        </label>
        {aside ? <span className={styles.aside}>{aside}</span> : null}
      </div>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className={styles.error}>
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className={styles.hint}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

Field.inputClass = styles.input;
