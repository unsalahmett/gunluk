"use client";

import { useActionState, useEffect, useState } from "react";
import { type SendCodeState, type VerifyCodeState, sendLoginCode, verifyLoginCode } from "@/app/login/actions";
import { CODE_LENGTH, RESEND_SECONDS, isCompleteCode, isValidEmail, normalizeCode } from "@/lib/login-errors";
import AuthShell from "./auth/AuthShell";
import Button, { ArrowIcon } from "./ui/Button";
import Field from "./ui/Field";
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

function StepLabel({ step }: { step: 1 | 2 }) {
  return (
    <p className={styles.step}>
      <span className={styles.stepBars} aria-hidden="true">
        <i data-on />
        <i data-on={step === 2 || undefined} />
      </span>
      Adım {step} / 2
    </p>
  );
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
      <AuthShell>
        <form action={sendAction} className={styles.form}>
          <StepLabel step={1} />
          <h1 className={styles.title}>Panele giriş</h1>
          <p className={styles.text}>
            Divizyon&apos;a kayıtlı e-posta adresinizi yazın; size {CODE_LENGTH} haneli, tek kullanımlık bir giriş kodu
            gönderelim.
          </p>
          <Field id="login-email" label="E-posta" error={sendError}>
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="ad@ornek.com"
              required
              autoFocus
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              readOnly={sending}
              aria-invalid={sendError !== null}
              aria-describedby={sendError ? "login-email-error" : undefined}
              className={Field.inputClass}
            />
          </Field>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            block
            busy={sending}
            disabled={!isValidEmail(email)}
            trailingIcon={<ArrowIcon />}
          >
            {sending ? "Kod gönderiliyor…" : "Kod gönder"}
          </Button>
          <p className={styles.note}>
            <LockIcon /> Şifre yok. Her girişte e-postanıza yeni bir kod gelir.
          </p>
        </form>
      </AuthShell>
    );
  }

  const verifyError = verifyState.status === "error" ? verifyState.message : null;
  // Tekrar gönderme bu adımda da hata verebilir (ör. çok fazla deneme); o da gösterilir.
  const error = verifyError ?? sendError;

  return (
    <AuthShell>
      <div className={styles.form}>
        <form action={verifyAction} className={styles.form}>
          <StepLabel step={2} />
          <h1 className={styles.title}>Kodu girin</h1>
          <p className={styles.text}>
            <strong className={styles.email}>{email}</strong> adresine {CODE_LENGTH} haneli bir kod gönderdik.
          </p>
          <input type="hidden" name="email" value={email} />
          <Field
            id="login-code"
            label={`${CODE_LENGTH} haneli kod`}
            error={error}
            hint="Kodu e-postanızdan kopyalayıp yapıştırabilirsiniz."
          >
            <div className={styles.code}>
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
                aria-describedby={error ? "login-code-error" : "login-code-hint"}
                className={styles.codeInput}
              />
              <div className={styles.boxes} aria-hidden="true" data-invalid={error !== null || undefined}>
                {Array.from({ length: CODE_LENGTH }, (_, index) => (
                  <span
                    key={index}
                    className={styles.box}
                    data-filled={index < code.length || undefined}
                    data-current={index === Math.min(code.length, CODE_LENGTH - 1) || undefined}
                  >
                    {code[index] ?? ""}
                  </span>
                ))}
              </div>
            </div>
          </Field>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            block
            busy={verifying}
            disabled={!isCompleteCode(code)}
            trailingIcon={<ArrowIcon />}
          >
            {verifying ? "Giriş yapılıyor…" : "Giriş yap"}
          </Button>
        </form>

        <div className={styles.row}>
          <form action={sendAction}>
            <input type="hidden" name="email" value={email} />
            <Button type="submit" variant="ghost" disabled={sending || resendIn > 0}>
              {resendIn > 0 ? `Kodu tekrar gönder · ${resendIn} sn` : sending ? "Gönderiliyor…" : "Kodu tekrar gönder"}
            </Button>
          </form>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setStep("email");
              setCode("");
            }}
          >
            E-postayı değiştir
          </Button>
        </div>
      </div>
    </AuthShell>
  );
}

function LockIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <rect x="3" y="7" width="10" height="7" rx="1" />
      <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
    </svg>
  );
}
