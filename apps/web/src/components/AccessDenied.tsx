import Icon from "./Icon";
import SignOutButton from "./SignOutButton";
import styles from "./AccessDenied.module.css";

// Yetkisi olmayan kullanıcıya gösterilen sayfa (GNL-3.1-T1, AC1).
// Başka hesapla girebilmek için çıkış düğmesi var (GNL-3.1-T5).
export default function AccessDenied() {
  return (
    <main className={styles.page}>
      <section className="glass">
        <span className={styles.icon}>
          <Icon name="records" size={28} />
        </span>
        <h1>Bu sayfaya erişim yetkiniz yok</h1>
        <p>Bu sayfayı yalnızca yetkili roller görebilir. Bir hata olduğunu düşünüyorsanız program ekibine başvurun.</p>
        <SignOutButton labeled />
      </section>
    </main>
  );
}
