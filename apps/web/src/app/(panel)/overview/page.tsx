import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import AccessDenied from "@/components/AccessDenied";
import { BarChart, Donut, RateBars } from "@/components/OverviewCharts";
import Sparkline from "@/components/Sparkline";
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

// Girişten sonraki açılış ekranı. Gerçek veriyle çizilenler: açık talep sayısı, talep durumu, ekip kayıt oranı ve
// dikkat gerektirenler (mevcut sorgular; kişi bazlı veri yok). "Örnek" etiketli kartlar ve grafik geçici örnek veridir
// (lib/overview-sample.ts); gerçek sorgulara bağlanınca etiket ve dosya kalkar.
export default function OverviewPage() {
  return (
    <Suspense fallback={<p>Yükleniyor…</p>}>
      <OverviewContent />
    </Suspense>
  );
}

function ageInDays(iso: string, now: number): number {
  return Math.max(0, Math.floor((now - Date.parse(iso)) / 86_400_000));
}

function lastDays(count: number, todayIso: string): string[] {
  const end = Date.parse(`${todayIso}T00:00:00Z`);
  return Array.from({ length: count }, (_, i) => String(new Date(end - (count - 1 - i) * 86_400_000).getUTCDate()));
}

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
  const k = SAMPLE_KPIS;

  return (
    <main className={styles.page}>
      <div className={styles.head}>
        <h1>Genel bakış</h1>
        <p>{role === "director" ? "Yalnız toplu sonuçlar; kişi bazlı veri gösterilmez." : "Programın güncel durumu."}</p>
      </div>

      <div className={styles.kpis}>
        <section className="glass">
          <h2>
            Bugün kayıt bırakan <em className={styles.sample}>Örnek</em>
          </h2>
          <p className={styles.value}>
            <strong>{k.today.value}</strong> <span>/{k.today.of}</span>
          </p>
          <p className={styles.delta}>
            <b className={styles.up}>▲ {k.today.delta}</b> {k.today.deltaLabel}
            <Sparkline values={k.today.series} />
          </p>
        </section>
        <section className="glass">
          <h2>Açık talep</h2>
          <p className={styles.value}>
            <strong>{open}</strong> <span>talep</span>
          </p>
          <p className={styles.delta}>
            <Link href="/requests">Talepleri aç</Link>
          </p>
        </section>
        <section className="glass">
          <h2>
            Ortalama ilk yanıt <em className={styles.sample}>Örnek</em>
          </h2>
          <p className={styles.value}>
            <strong>{k.firstReply.value}</strong> <span>{k.firstReply.unit}</span>
          </p>
          <p className={styles.delta}>
            <b className={styles.up}>▲ {k.firstReply.delta}</b> {k.firstReply.deltaLabel}
            <Sparkline values={k.firstReply.series} />
          </p>
        </section>
        <section className="glass">
          <h2>
            Çözüm oranı <em className={styles.sample}>Örnek</em>
          </h2>
          <p className={styles.value}>
            <strong>{k.resolution.value}</strong> <span>{k.resolution.unit}</span>
          </p>
          <p className={styles.delta}>
            <b className={styles.up}>▲ {k.resolution.delta}</b> {k.resolution.deltaLabel}
            <Sparkline values={k.resolution.series} />
          </p>
        </section>
      </div>

      <div className={styles.grid2}>
        <section className="glass">
          <header>
            <h2>
              Günlük kayıt sayısı <em className={styles.sample}>Örnek</em>
            </h2>
            <small>Son 14 gün · hafta sonu düşük</small>
          </header>
          <BarChart values={SAMPLE_DAILY_ENTRIES} labels={lastDays(SAMPLE_DAILY_ENTRIES.length, today)} />
        </section>
        <section className="glass">
          <header>
            <h2>Talep durumu</h2>
            <small>Görebildiğin talepler</small>
          </header>
          <Donut
            caption="talep"
            slices={[
              { label: "Açık", value: count("open"), color: "#fab758" },
              { label: "Üstlenildi", value: count("claimed"), color: "#3f8fb5" },
              { label: "Yanıtlandı", value: count("answered"), color: "#2f9e6b" },
              { label: "Kapandı", value: count("closed", "cancelled"), color: "#9aa1ad" },
            ]}
          />
        </section>
      </div>

      <div className={styles.grid2}>
        <section className="glass">
          <header>
            <h2>Ekip kayıt oranı</h2>
            <Link href="/team-comparison">Karşılaştır</Link>
          </header>
          {coverage.length === 0 ? (
            <p className={styles.empty}>Seçili dönemde program günü yok.</p>
          ) : (
            <RateBars rows={coverage.map((c) => ({ label: c.squad_name, rate: c.coverage }))} />
          )}
        </section>
        <section className="glass">
          <header>
            <h2>Dikkat gerektirenler</h2>
            <small>{awaiting.length} madde</small>
          </header>
          {awaiting.length === 0 ? (
            <p className={styles.empty}>Yanıt bekleyen talep yok.</p>
          ) : (
            <ul className={styles.attention}>
              {awaiting.slice(0, 4).map((r) => (
                <li key={r.id}>
                  <Link href={`/requests/${r.id}`}>
                    <span className={styles.mark} aria-hidden="true">
                      !
                    </span>
                    <span>
                      {r.tracking_no} · {r.title}
                      <small>{ageInDays(r.created_at, now)} gündür yanıt bekliyor</small>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
