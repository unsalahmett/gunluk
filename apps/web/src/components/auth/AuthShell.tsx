import type { CSSProperties, ReactNode } from "react";
import Brand from "@/components/Brand";
import ThemeToggle from "@/components/ThemeToggle";
import styles from "./AuthShell.module.css";
import TypedWord from "./TypedWord";

// Giriş ekranının iskeleti · Divizyon marka dili (divizyon.org): beyaz zemin, el çizimi illüstrasyon
// (siyah kontur, amber dolgu), noktalı süsleme. Hareket dili mekanik: deklanşör gibi açılan pano,
// nokta vuruşlu yazıcı gibi basılan noktalar, adım adım dolaşan imleç, daktilo gibi silinip yazılan kelime.
// "Hareketi azalt" açıkken globals.css bütün animasyonları kapatır; sayfa son hâliyle görünür.

const DOT_COLS = 8;
const DOT_ROWS = 8;
const WORDS = ["hikâyesini", "ritmini", "gelişimini", "emeğini"];

function DotMatrix() {
  return (
    <span className={styles.dots} aria-hidden="true">
      {Array.from({ length: DOT_COLS * DOT_ROWS }, (_, i) => (
        <i key={i} style={{ "--n": i } as CSSProperties} />
      ))}
      <b className={styles.cursor} />
    </span>
  );
}

function CropMarks() {
  return (
    <>
      <span className={`${styles.crop} ${styles.tl}`} aria-hidden="true" />
      <span className={`${styles.crop} ${styles.tr}`} aria-hidden="true" />
      <span className={`${styles.crop} ${styles.bl}`} aria-hidden="true" />
      <span className={`${styles.crop} ${styles.br}`} aria-hidden="true" />
    </>
  );
}

export default function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.brand}>
          <Brand variant="yatay" />
          <span className={styles.tag}>Program paneli</span>
        </div>
        <div className={styles.toggle}>
          <ThemeToggle />
        </div>
      </header>

      <main className={styles.main}>
        <figure className={styles.art}>
          <DotMatrix />
          <div className={styles.frame}>
            <CropMarks />
            <div className={styles.board}>
              {/* eslint-disable-next-line @next/next/no-img-element -- statik illüstrasyon, yeniden boyutlandırma gerekmez */}
              <img src="/illustrations/panel-login.webp" alt="" width={900} height={1124} className={styles.image} />
            </div>
          </div>
          <figcaption className={styles.caption}>
            Her gün bırakılan iz, programın{" "}
            <TypedWord words={WORDS} />
            yazar.
          </figcaption>
        </figure>

        <section className={styles.form}>{children}</section>
      </main>

      <footer className={styles.footer}>
        <span>© Divizyon · Açık İnovasyon Platformu</span>
        <span>Erişim sorunu mu yaşıyorsunuz? Program ekibine yazın.</span>
      </footer>
    </div>
  );
}
