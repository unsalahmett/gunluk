import { Suspense } from "react";
import Brand from "@/components/Brand";
import PanelBrandLabel from "@/components/PanelBrandLabel";
import PanelMenu from "@/components/PanelMenu";
import ThemeToggle from "@/components/ThemeToggle";
import TopBar from "@/components/TopBar";
import UserBlock from "@/components/UserBlock";
import styles from "./layout.module.css";

// Oturum açmış kullanıcının panel sayfalarının ortak çerçevesi: sol menü (role göre), tema ve çıkış.
// Giriş sayfası bu grubun dışındadır (app/login). Kullanıcıya bağlı kısımlar Suspense içindedir (cacheComponents).
export default function PanelLayout({ children }: LayoutProps<"/">) {
  return (
    <div className={styles.shell}>
      <aside className={styles.side}>
        <div className={styles.brand}>
          <Brand variant="yatay" />
          <Suspense fallback={null}>
            <PanelBrandLabel />
          </Suspense>
        </div>
        <Suspense fallback={null}>
          <PanelMenu />
        </Suspense>
        <div className={styles.foot}>
          <ThemeToggle />
          <Suspense fallback={null}>
            <UserBlock />
          </Suspense>
        </div>
      </aside>
      <div className={styles.content}>
        <Suspense fallback={null}>
          <TopBar />
        </Suspense>
        {children}
      </div>
    </div>
  );
}
