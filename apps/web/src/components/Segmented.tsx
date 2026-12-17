"use client";

import styles from "./Segmented.module.css";

type Props<T extends string> = {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

// İki ya da üç seçenekli anahtar; seçimi yaylanarak kayan gösterge taşır (CSS'te --index ve --count).
export default function Segmented<T extends string>({ label, options, value, onChange }: Props<T>) {
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  return (
    <div
      className={styles.group}
      role="group"
      aria-label={label}
      style={{ "--index": index, "--count": options.length } as React.CSSProperties}
    >
      <span className={styles.lens} aria-hidden="true" />
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
