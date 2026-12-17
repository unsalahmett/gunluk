import { signOut } from "@/app/login/actions";
import Icon from "./Icon";
import styles from "./SignOutButton.module.css";

// 28 · GNL-3.1-T5 · Panelden çıkış. Oturumu kapatır, giriş sayfasına döner.
// Menüde yalnız simge, erişim yok sayfasında yazılı düğme.
export default function SignOutButton({ labeled = false }: { labeled?: boolean }) {
  return (
    <form action={signOut} className={styles.form}>
      <button type="submit" className={labeled ? styles.labeled : styles.button} aria-label="Çıkış yap" title="Çıkış yap">
        <Icon name="logout" size={18} />
        {labeled ? <span>Çıkış yap</span> : null}
      </button>
    </form>
  );
}
