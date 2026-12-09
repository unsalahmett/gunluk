import SignOutButton from "./SignOutButton";

// Yetkisi olmayan kullanıcıya gösterilen sayfa (GNL-3.1-T1, AC1).
// Başka hesapla girebilmek için çıkış düğmesi var (GNL-3.1-T5).
export default function AccessDenied() {
  return (
    <main>
      <h1>Bu sayfaya erişim yetkiniz yok</h1>
      <p>Bu sayfayı yalnızca yetkili roller görebilir. Bir hata olduğunu düşünüyorsanız program ekibine başvurun.</p>
      <p>
        <SignOutButton />
      </p>
    </main>
  );
}
