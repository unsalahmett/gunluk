import type { Metadata } from "next";
import { Suspense } from "react";
import AccessDenied from "@/components/AccessDenied";
import Avatar from "@/components/Avatar";
import StudioBookingReview from "@/components/StudioBookingReview";
import { checkStudioReviewAccess } from "@/lib/panel-access";
import { fetchPendingStudioBookings, formatRequestedAt, formatSlot } from "@/lib/studio-bookings-query";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Stüdyo onayı",
};

// R · R-25 · Program ekibinin Stüdyo (Sprint Odası) rezervasyon isteklerini onayladığı ya da reddettiği sayfa.
// Yalnız Program ekibi (gunluk / studio_bookings / update); asıl koruma veritabanı işlevlerindedir.
// Oturum isteğe bağlı okunduğu için Suspense içinde çalışır (cacheComponents).
// Yeni arayüz: başlık ve açıklama üst çubukta; istekler tek panelde avatarlı satırlar, kararlar satırın sağında.
export default function StudioPage() {
  return (
    <Suspense fallback={<p>Yükleniyor…</p>}>
      <StudioContent />
    </Suspense>
  );
}

async function StudioContent() {
  const access = await checkStudioReviewAccess();
  if (access.status === "denied") {
    return <AccessDenied />;
  }

  const bookings = await fetchPendingStudioBookings();

  return (
    <main className={styles.page}>
      <section className={styles.panel} aria-labelledby="studio-heading">
        <header className={styles.head}>
          <h2 id="studio-heading">Bekleyen istekler</h2>
          <span className={styles.count}>{bookings.length}</span>
        </header>
        {bookings.length === 0 ? (
          <p className={styles.empty}>Bekleyen istek yok.</p>
        ) : (
          <ul className={styles.list} aria-label="Bekleyen rezervasyon istekleri">
            {bookings.map((booking) => (
              <li key={booking.booking_id} className={styles.item}>
                <Avatar name={booking.person_name} size={36} />
                <div className={styles.info}>
                  <p className={styles.person}>{booking.person_name}</p>
                  <p className={styles.slot}>
                    <span className={styles.room}>{booking.room_name}</span>
                    {formatSlot(booking.starts_at, booking.ends_at)}
                  </p>
                  <p className={styles.purpose}>{booking.purpose}</p>
                  <p className={styles.requested}>İstek: {formatRequestedAt(booking.requested_at)}</p>
                </div>
                <StudioBookingReview bookingId={booking.booking_id} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
