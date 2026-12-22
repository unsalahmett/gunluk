import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import AccessDenied from "@/components/AccessDenied";
import AttachmentList from "@/components/AttachmentList";
import FeedbackStatusForm from "@/components/FeedbackStatusForm";
import MessageThread from "@/components/MessageThread";
import ReassignForm from "@/components/ReassignForm";
import ReplyBox from "@/components/ReplyBox";
import { checkRequestsAccess } from "@/lib/panel-access";
import { formatRecordDate } from "@/lib/record-format";
import { fetchRequestDetail } from "@/lib/request-detail-query";
import { canReassignRequests, fetchCurrentAssignment, fetchReassignOptions } from "@/lib/request-reassign";
import { markRequestOpenedInPanel } from "@/lib/requests-query";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Talep",
};

/**
 * Kapanmış ya da iptal edilmiş talep: mesaj yazılamaz (veritabanı tetikleyicisi 42501 ile reddeder; GNL-2.10-T2 AC5)
 * ve yönlendirilemez (gunluk.reassign_request 55000 ile reddeder; 36 · GNL-2.R4).
 */
const CLOSED_STATUSES = ["closed", "cancelled"];

// 11 · GNL-3.7-T1 · Talep detay sayfası
// Oturum ve talep id'si isteğe bağlı olduğu için ikisi de Suspense içinde okunur (cacheComponents).
export default function RequestDetailPage({ params }: PageProps<"/requests/[id]">) {
  return (
    <Suspense fallback={<p>Yükleniyor…</p>}>
      <RequestDetailContent params={params} />
    </Suspense>
  );
}

async function RequestDetailContent({ params }: Pick<PageProps<"/requests/[id]">, "params">) {
  // İnceleme isteği (#73): talep ekranlarına yalnız sorumlu grup üyeleri ve requests_all izni olanlar girer.
  const access = await checkRequestsAccess();

  if (access.status === "denied") {
    return <AccessDenied />;
  }

  const { id } = await params;
  const request = await fetchRequestDetail(id);

  // Talep yoksa ya da kişi göremiyorsa (RLS) ayrım yapılmaz: ikisinde de "bulunamadı".
  if (!request) {
    notFound();
  }

  // 16 · GNL-3.9-T1: elle atanan kişi herkese gösterilir; yönlendirme bölümü yalnız yönlendirme izni olana (AC1).
  // 36 · GNL-2.R4: kapanmış ya da iptal edilmiş talepte yönlendirme bölümü hiç gösterilmez.
  const isClosed = CLOSED_STATUSES.includes(request.statusCode);
  const [assignment, canReassign] = await Promise.all([fetchCurrentAssignment(request.id), canReassignRequests()]);
  const reassignOptions = canReassign && !isClosed ? await fetchReassignOptions() : null;

  // GNL-3.6-T1: panelde ilk açılma zamanı. Yalnız sorumlu yazabilir, alan doluysa değişmez; hata sayfayı bozmaz.
  // Talep kutusundaki kalın satır (GNL-3.6-T2, AC5) bundan sonra normal yazıyla görünür.
  if (request.firstOpenedInPanel) {
    await markRequestOpenedInPanel(request.id);
  }

  return (
    <main className={styles.page}>
      <Link href="/requests" className={styles.back}>
        ‹ Talepler
      </Link>

      <div className={styles.layout}>
        <article className={`glass ${styles.main}`}>
          <p className={styles.meta}>
            <span className={`${styles.status} ${styles[`status_${request.statusCode}`] ?? ""}`}>{request.statusName}</span>
            <span>
              Takip no {request.trackingNo} · {request.typeName}
              {request.subtypeName ? ` · ${request.subtypeName}` : null} ·{" "}
              <time dateTime={request.createdAt}>{formatRecordDate(request.createdAt)}</time>
            </span>
          </p>
          <h1 className={styles.title}>{request.title}</h1>

          <dl className={styles.fields}>
            <dt>Talep sahibi</dt>
            <dd>
              {request.ownerName}
              {request.ownerRole ? ` · ${request.ownerRole}` : null}
            </dd>
          </dl>

          <section className={styles.section}>
            <h2>Açıklama</h2>
            <p className={styles.description}>{request.description}</p>
          </section>

          <section className={styles.section}>
            <h2>Ekler</h2>
            {request.attachments.length > 0 ? <AttachmentList items={request.attachments} /> : <p>Ek yok.</p>}
          </section>

          <section className={`${styles.section} ${styles.thread}`}>
            <h2>Yazışma</h2>
            <MessageThread messages={request.messages} canMarkResolution={request.canMarkResolution} />
          </section>

          {/* 13 · GNL-3.7-T3 · Yanıt gönderme kutusu. Kimin yazabileceğine ve kapanmış talebe yazılamamasına veritabanı karar verir. */}
          <section className={styles.section}>
            {/* QA revizesi (7 Aralık): kapanmış ya da iptal edilmiş talepte kutu gösterilmez; yazılsa da gönderilemiyordu. */}
            {isClosed ? (
              <p className={styles.closedNote}>Talebin durumu “{request.statusName}” olduğu için yanıt yazılamaz.</p>
            ) : (
              <ReplyBox requestId={request.id} />
            )}
          </section>
        </article>

        <aside className={styles.aside}>
          <section className="glass">
            <dl className={styles.facts}>
              <dt>Durum</dt>
              <dd>{request.statusName}</dd>

              {/* 12 · GNL-3.7-T2 revize: geri bildirimde program ekibinin kararı (mobilde de aynı ad) */}
              {request.feedbackStatusName !== null ? (
                <>
                  <dt>Geri bildirim</dt>
                  <dd>{request.feedbackStatusName}</dd>
                </>
              ) : null}

              <dt>Atanan grup</dt>
              <dd>
                {request.groupName !== null ? (
                  request.groupName
                ) : assignment?.userName ? (
                  "—"
                ) : (
                  <span className={styles.unassigned}>Atama bekliyor</span>
                )}
              </dd>

              {/* 16 · GNL-3.9-T1: talep gruba değil bir kişiye yönlendirildiyse */}
              {assignment?.userName ? (
                <>
                  <dt>Atanan kişi</dt>
                  <dd>{assignment.userName}</dd>
                </>
              ) : null}

              <dt>Üstlenenler</dt>
              <dd>{request.claimants.length > 0 ? request.claimants.map((c) => c.name).join(", ") : "—"}</dd>
            </dl>
          </section>

          {/* 12 · GNL-3.7-T2 revize: geri bildirim durumunu yalnız sorumlu seçer */}
          {request.canSetFeedbackStatus && request.feedbackOptions.length > 0 ? (
            <section className="glass">
              <h2>Geri bildirim durumu</h2>
              <FeedbackStatusForm
                requestId={request.id}
                options={request.feedbackOptions}
                current={request.feedbackStatus}
              />
            </section>
          ) : null}

          {reassignOptions && assignment ? (
            <section className="glass">
              <h2>Kime yönlendirilsin?</h2>
              <ReassignForm requestId={request.id} options={reassignOptions} current={assignment} />
            </section>
          ) : null}
        </aside>
      </div>
    </main>
  );
}