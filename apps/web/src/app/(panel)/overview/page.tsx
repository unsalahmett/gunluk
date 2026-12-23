import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { CSSProperties, ReactNode } from "react";
import { Suspense } from "react";
import AccessDenied from "@/components/AccessDenied";
import Icon, { type IconName } from "@/components/Icon";
import { BarChart, Donut, RateBars } from "@/components/OverviewCharts";
import { ArrowIcon } from "@/components/ui/Button";
import Ticker from "@/components/ui/Ticker";
import { istanbulToday } from "@/lib/attendance-grid";
import { defaultPeriod } from "@/lib/coverage-filters";
import { fetchCoverage } from "@/lib/coverage-query";
import { fetchSprintOptions } from "@/lib/filter-options";
import { LOGIN_PATH } from "@/lib/panel-access";
import { getPanelRole } from "@/lib/panel-role";
import { SAMPLE_DAILY_ENTRIES, SAMPLE_KPIS } from "@/lib/overview-sample";
import { AWAITING_REPLY_STATUSES, fetchPanelRequests } from "@/lib/requests-query";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Genel bakış",
};

// Girişten sonraki açılış ekranı. Gerçek veriyle çizilenler: açık talep sayısı,
// talep durumu, ekip kayıt oranı ve yanıt bekleyenler (mevcut sorgular; kişi bazlı veri yok). "Bugün kayıt bırakan", "Ortalama ilk yanıt",
// "Çözüm oranı" kartları ve grafik geçici örnek veridir (lib/overview-sample.ts); kartlardaki "Örnek" etiketi showcase için
// kaldırıldı (grafikte durur). Gerçek sorgulara bağlanınca dosya ve grafikteki etiket de kalkar.
// Hareket dili mekanik: kartlar sırayla yerine oturur, sayılar kademeli sayar.
export default function OverviewPage() {
  return (
    <Suspense fallback={<p>Yükleniyor…</p>}>
      <OverviewContent />
    </Suspense>
  );
}

const DAY = 86_400_000;
const utc = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

function ageInDays(iso: string, now: number): number {
  return Math.max(0, Math.floor((now - Date.parse(iso)) / DAY));
}

function lastDays(count: number, todayIso: string): string[] {
  const end = utc(todayIso);
  return Array.from({ length: count }, (_, i) => String(new Date(end - (count - 1 - i) * DAY).getUTCDate()));
}


// Talep durumları (Talepler ekranındaki durum kartlarıyla aynı sıra ve adlar).
const STATUS_LABEL: Record<string, string> = {
  open: "Açık",
  claimed: "Üstlenildi",
  answered: "Yanıtlandı",
  closed: "Kapandı",
  cancelled: "İptal",
};

async function OverviewContent() {
  const { role, email } = await getPanelRole();
  if (!email) redirect(LOGIN_PATH);
  if (!role) return <AccessDenied />;

  const today = istanbulToday();
  const sprints = await fetchSprintOptions();
  const [requests, coverage] = await Promise.all([
    fetchPanelRequests(),
    fetchCoverage({ period: defaultPeriod(sprints, today), squadIds: null }),
  ]);

  const count = (...codes: string[]) => requests.filter((r) => codes.includes(r.status)).length;
  const open = count("open", "claimed");
  const awaiting = requests
    .filter((r) => AWAITING_REPLY_STATUSES.includes(r.status))
    .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
  // Gün farkı İstanbul bugününden hesaplanır (saat okunmaz; render saf kalır).
  const now = Date.parse(`${today}T23:59:59Z`);
  const oldest = awaiting.length ? ageInDays(awaiting[0].created_at, now) : 0;
  // Özet ekranda en yüksek oranlı 6 ekip; üyesi olmayan ekipler sona. Tam liste Ekip karşılaştırma ekranında.
  const topTeams = [...coverage].sort((a, b) => (b.coverage ?? -1) - (a.coverage ?? -1)).slice(0, 6);
  const k = SAMPLE_KPIS;

  return (
    <main className={styles.page}>
      <h1 className="sr-only">Genel bakış</h1>

      {/* ---------- Özet kartları ---------- */}
      <div className={styles.kpis}>
        <Kpi i={1} icon="records" tone="amber" label="Bugün kayıt bırakan">
          <p className={styles.value}>
            <strong>
              <Ticker value={k.today.value} delay={300} />
            </strong>
            <span>/{k.today.of}</span>
          </p>
          <p className={styles.delta}>
            <span className={styles.up}>▲ {k.today.delta}</span> {k.today.deltaLabel}
          </p>
        </Kpi>
        <Kpi i={2} icon="requests" tone="violet" label="Açık talep">
          <p className={styles.value}>
            <strong>
              <Ticker value={open} delay={370} />
            </strong>
            <span>talep</span>
          </p>
          <p className={styles.delta}>
            {awaiting.length > 0 ? (
              <span className={styles.flag}>En eski {oldest} gün</span>
            ) : (
              <span className={styles.up}>Bekleyen yok</span>
            )}
            <Link href="/requests" className={styles.more}>
              Talepler <ArrowIcon />
            </Link>
          </p>
        </Kpi>
        <Kpi i={3} icon="calendar" tone="blue" label="Ortalama ilk yanıt">
          <p className={styles.value}>
            <strong>{k.firstReply.value}</strong>
            <span>{k.firstReply.unit}</span>
          </p>
          <p className={styles.delta}>
            <span className={styles.up}>▼ {k.firstReply.delta}</span> {k.firstReply.deltaLabel}
          </p>
        </Kpi>
        <Kpi i={4} icon="compare" tone="green" label="Çözüm oranı">
          <p className={styles.value}>
            <strong>
              %<Ticker value={Number(String(k.resolution.value).replace("%", ""))} delay={510} />
            </strong>
            <span>{k.resolution.unit}</span>
          </p>
          <p className={styles.delta}>
            <span className={styles.up}>▲ {k.resolution.delta}</span> {k.resolution.deltaLabel}
          </p>
        </Kpi>
      </div>

      {/* ---------- Grafikler ---------- */}
      <div className={styles.grid2}>
        <Panel i={5} title="Günlük kayıt sayısı" sample note="Son 14 gün · hafta sonu düşük">
          <BarChart values={SAMPLE_DAILY_ENTRIES} labels={lastDays(SAMPLE_DAILY_ENTRIES.length, today)} />
        </Panel>
        <Panel i={6} title="Talep durumu" note="Görebildiğin talepler">
          <Donut
            caption="talep"
            slices={[
              { label: "Açık", value: count("open"), color: "var(--st-open)" },
              { label: "Üstlenildi", value: count("claimed"), color: "var(--accent)" },
              { label: "Yanıtlandı", value: count("answered"), color: "var(--kind-interaction)" },
              { label: "Kapandı", value: count("closed", "cancelled"), color: "var(--st-closed)" },
            ]}
          />
        </Panel>
      </div>

      <div className={`${styles.grid2} ${styles.even}`}>
        <Panel
          i={7}
          title="Ekip kayıt oranı"
          action={
            <Link href="/team-comparison" className={styles.more}>
              Karşılaştır <ArrowIcon />
            </Link>
          }
        >
          {coverage.length === 0 ? (
            <p className={styles.empty}>Seçili dönemde program günü yok.</p>
          ) : (
            <>
              <RateBars rows={topTeams.map((c) => ({ label: c.squad_name, rate: c.coverage }))} />
              {coverage.length > topTeams.length && (
                <small className={styles.allTeams}>
                  En yüksek {topTeams.length} ekip gösteriliyor · {coverage.length - topTeams.length} ekip daha Ekip karşılaştırma ekranında.
                </small>
              )}
            </>
          )}
        </Panel>
        <Panel i={8} title="Yanıt bekleyenler" note={`${awaiting.length} talep`} flush>
          {awaiting.length === 0 ? (
            <p className={`${styles.empty} ${styles.pad}`}>Yanıt bekleyen talep yok.</p>
          ) : (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Talep</th>
                  <th scope="col">Durum</th>
                  <th scope="col">Bekliyor</th>
                </tr>
              </thead>
              <tbody>
                {awaiting.slice(0, 5).map((r, i) => {
                  const age = ageInDays(r.created_at, now);
                  return (
                    <tr key={r.id} style={{ "--r": i } as CSSProperties}>
                      <td>
                        <Link href={`/requests/${r.id}`} className={styles.reqLink}>
                          <span className={styles.trk}>{r.tracking_no}</span>
                          <span className={styles.reqTitle}>{r.title}</span>
                        </Link>
                      </td>
                      <td>
                        <span className={styles.pill} data-status={r.status}>
                          {STATUS_LABEL[r.status] ?? r.status}
                        </span>
                      </td>
                      <td>
                        <span className={styles.age} data-level={age >= 14 ? "high" : age >= 7 ? "mid" : "low"}>
                          <b>{age} gün</b>
                          <i style={{ "--w": `${Math.min(age, 30) / 30}` } as CSSProperties} aria-hidden="true" />
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </Panel>
      </div>
    </main>
  );
}

type Tone = "amber" | "violet" | "blue" | "green";

function Kpi({ i, icon, tone, label, sample, children }: { i: number; icon: IconName; tone: Tone; label: string; sample?: boolean; children: ReactNode }) {
  return (
    <section className={`${styles.card} ${styles.kpi}`} style={{ "--i": i } as CSSProperties}>
      <header className={styles.kpiHead}>
        <span className={styles.tile} data-tone={tone}>
          <Icon name={icon} size={18} />
        </span>
        <h2>{label}</h2>
        {sample && <em className={styles.sample}>Örnek</em>}
      </header>
      {children}
    </section>
  );
}

function Panel({
  i,
  title,
  note,
  sample,
  action,
  flush,
  children,
}: {
  i: number;
  title: string;
  note?: string;
  sample?: boolean;
  action?: ReactNode;
  flush?: boolean;
  children: ReactNode;
}) {
  return (
    <section className={`${styles.card} ${styles.panel}`} data-flush={flush || undefined} style={{ "--i": i } as CSSProperties}>
      <header className={styles.panelHead}>
        <h2>
          {title}
          {sample && <em className={styles.sample}>Örnek</em>}
        </h2>
        {action ?? (note ? <small>{note}</small> : null)}
      </header>
      {children}
    </section>
  );
}
