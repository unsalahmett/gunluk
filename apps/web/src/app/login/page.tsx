import type { Metadata } from "next";
import LoginForm from "@/components/LoginForm";

// 28 · GNL-3.1-T5 · Panel giriş sayfası. Oturum yokken panel sayfaları buraya yönlendirir (LOGIN_PATH).
export const metadata: Metadata = {
  title: "Giriş",
};

export default function LoginPage() {
  return <LoginForm />;
}
