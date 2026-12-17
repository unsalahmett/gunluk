"use client";

import { useActionState, useEffect, useState } from "react";
import { type SendCodeState, type VerifyCodeState, sendLoginCode, verifyLoginCode } from "@/app/login/actions";
import { CODE_LENGTH, RESEND_SECONDS, isCompleteCode, isValidEmail, normalizeCode } from "@/lib/login-errors";
import Brand from "./Brand";
import ThemeToggle from "./ThemeToggle";
import styles from "./LoginForm.module.css";

// 28 · GNL-3.1-T5 · Panel girişi: önce e-posta, sonra e-postaya gelen kod. Şifre yok, hesap açılmaz.
// Akış mobildeki girişle aynı (40 · GNL-1.1-T3).

// Sunucu işlemine hiç ulaşılamadı ya da işlem beklenmedik şekilde düştü.
const SEND_FAILED = "Kod gönderilemedi. Bağlantınızı kontrol edip tekrar deneyin.";

type Step = "email" | "code";

function secondsLeft(sentAt: number | null, now: number): number {
  if (sentAt === null) return 0;
  return Math.max(0, RESEND_SECONDS - Math.floor((now - sentAt) / 1000));
}

export default function LoginForm() {
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sentAt, setSentAt] = useState<number | null>(null);
  // Sayacın saati yalnız kod gönderilince ve sayaç çalışırken okunur; sayfa önceden oluşturulurken saat okunmaz.
  const [now, setNow] = useState(0);

  const [sendState, sendAction, sending] = useActionState<SendCodeState, FormData>(async (prev, formData) => {
    let result: SendCodeState;
    try {
      result = await sendLoginCode(prev, formData);
    } catch (error) {
      console.error("Giriş kodu gönderilemedi", error);
      result = { status: "error", email, message: SEND_FAILED };
    }
    if (result.status === "sent") {
      setStep("code");
      setCode("");
      setSentAt(Date.now());
      setNow(Date.now());
    }
    return result;
  }, { status: "idle" });

  // Doğrulama başarılıysa sunucu işlemi Kayıtlar ekranına yönlendirir; burada yalnız hata döner.
  const [verifyState, verifyAction, verifying] = useActionState<VerifyCodeState, FormData>(verifyLoginCode, {
    status: "idle",
  });

  // "Kodu tekrar gönder" sayacı
  useEffect(() => {
    if (step !== "code" || sentAt === null) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [step, sentAt]);

  const resendIn = secondsLeft(sentAt, now);
  const sendError = sendState.status === "error" ? sendState.message : null;

  if (step === "email") {
    return (
      <main className={styles.page}>
        <div className={styles.theme}>
          <ThemeToggle />
        </div>
        <div className={styles.logo}>
          <Brand variant="dikey" />
        </div>
        <form action={sendAction} className={styles.card}>
          <h1 className={styles.title}>Panele giriş</h1>
          <p className={styles.text}>
            Divizyon&apos;a kayıtlı e-posta adresinizi yazın. Size {CODE_LENGTH} haneli bir giriş kodu gönderelim.
          </p>
          <label htmlFor="login-email" className={styles.label}>
            E-posta
          </label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            autoFocus
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            readOnly={sending}
            aria-invalid={sendError !== null}
            aria-describedby={sendError ? "login-email-error" : undefined}
            className={styles.input}
          />
          {sendError && (
            <p id="login-email-error" role="alert" className={styles.error}>
              {sendError}
            </p>
          )}
          <button type="submit" disabled={sending || !isValidEmail(email)} className={styles.button} data-busy={sending}>
            {sending ? "Kod gönderiliyor…" : "Kod gönder"}
            <span className={styles.arrow} aria-hidden="true">→</span>
          </button>
        </form>
      </main>
    );
  }

  const verifyError = verifyState.status === "error" ? verifyState.message : null;
  // Tekrar gönderme bu adımda da hata verebilir (ör. çok fazla deneme); o da gösterilir.
  const error = verifyError ?? sendError;

  return (
    <main className={styles.page}>
        <div className={styles.theme}>
          <ThemeToggle />
        </div>
        <div className={styles.logo}>
          <Brand variant="dikey" />
        </div>
      <div className={styles.card}>
        <form action={verifyAction} className={styles.stack}>
          <h1 className={styles.title}>Kodu girin</h1>
          <p className={styles.text}>
            <strong>{email}</strong> adresine {CODE_LENGTH} haneli bir kod gönderdik.
          </p>
          <input type="hidden" name="email" value={email} />
          <label htmlFor="login-code" className={styles.label}>
            {CODE_LENGTH} haneli kod
          </label>
          <input
            id="login-code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            maxLength={CODE_LENGTH}
            value={code}
            onChange={(event) => setCode(normalizeCode(event.target.value))}
            readOnly={verifying}
            aria-invalid={error !== null}
            aria-describedby={error ? "login-code-error" : undefined}
            className={`${styles.input} ${styles.code}`}
          />
          {error ? (
            <p id="login-code-error" role="alert" className={styles.error}>
              {error}
            </p>
          ) : (
            <p className={styles.hint}>Kodu e-postanızdan kopyalayıp yapıştırabilirsiniz.</p>
          )}
          <button type="submit" disabled={verifying || !isCompleteCode(code)} className={styles.button} data-busy={verifying}>
            {verifying ? "Giriş yapılıyor…" : "Giriş yap"}
            <span className={styles.arrow} aria-hidden="true">→</span>
          </button>
        </form>

        <div className={styles.row}>
          <form action={sendAction}>
            <input type="hidden" name="email" value={email} />
            <button type="submit" disabled={sending || resendIn > 0} className={styles.link}>
              {resendIn > 0 ? `Kodu tekrar gönder (${resendIn} sn)` : sending ? "Gönderiliyor…" : "Kodu tekrar gönder"}
            </button>
          </form>
          <button
            type="button"
            className={styles.link}
            onClick={() => {
              setStep("email");
              setCode("");
            }}
          >
            E-postayı değiştir
          </button>
        </div>
      </div>
    </main>
  );
}
