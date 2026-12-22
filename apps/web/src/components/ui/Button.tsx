import type { ButtonHTMLAttributes, ReactNode } from "react";
import styles from "./Button.module.css";

// Web paneli bileşen seti · Düğme.
// primary: ekranın tek ana eylemi (amber, yazı ink). secondary: ikincil eylem. ghost: metin bağlantısı gibi.
// danger: geri alınamaz eylem. busy: işlem sürerken dönen gösterge (yazı kalır, düğme pasif).
type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "md" | "lg";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  busy?: boolean;
  block?: boolean;
  trailingIcon?: ReactNode;
};

export default function Button({
  variant = "secondary",
  size = "md",
  busy = false,
  block = false,
  trailingIcon,
  className,
  disabled,
  children,
  ...rest
}: ButtonProps) {
  const classes = [styles.button, styles[variant], styles[size], block ? styles.block : "", className ?? ""]
    .filter(Boolean)
    .join(" ");
  return (
    <button {...rest} className={classes} disabled={disabled || busy} data-busy={busy || undefined}>
      {busy ? <span className={styles.spinner} aria-hidden="true" /> : null}
      <span>{children}</span>
      {trailingIcon && !busy ? (
        <span className={styles.icon} aria-hidden="true">
          {trailingIcon}
        </span>
      ) : null}
    </button>
  );
}

/** Düğme içi sağ ok (→). */
export function ArrowIcon() {
  return (
    <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square">
      <path d="M4 10h11M11 5l5 5-5 5" />
    </svg>
  );
}
