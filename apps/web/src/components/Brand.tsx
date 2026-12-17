import styles from "./Brand.module.css";

// Logonun açık ve koyu sürümü birlikte durur; tema CSS'i görünür olanı seçer (Brand.module.css).
export default function Brand({ variant }: { variant: "yatay" | "dikey" }) {
  return (
    <span className={styles.brand}>
      {/* eslint-disable-next-line @next/next/no-img-element -- SVG logo, yeniden boyutlandırma gerekmez */}
      <img className={styles.light} src={`/brand/logo-${variant}-light.svg`} alt="Divizyon Günlük" />
      {/* eslint-disable-next-line @next/next/no-img-element -- SVG logo, yeniden boyutlandırma gerekmez */}
      <img className={styles.dark} src={`/brand/logo-${variant}-dark.svg`} alt="" aria-hidden="true" />
    </span>
  );
}
