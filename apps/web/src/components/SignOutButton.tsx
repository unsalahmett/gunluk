import { signOut } from "@/app/login/actions";
import styles from "./SignOutButton.module.css";

// 28 · GNL-3.1-T5 · Panelden çıkış. Oturumu kapatır, giriş sayfasına döner.
export default function SignOutButton() {
  return (
    <form action={signOut} className={styles.form}>
      <button type="submit" className={styles.button}>
        Çıkış yap
      </button>
    </form>
  );
}
