import { redirect } from "next/navigation";

// Ana adres panelin açılış ekranına gider; girişten sonraki adresle aynı (login/actions.ts, AFTER_LOGIN_PATH).
// Oturum yoksa genel bakış kişiyi giriş sayfasına yönlendirir.
export default function Home() {
  redirect("/overview");
}
