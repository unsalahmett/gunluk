import { redirect } from "next/navigation";

// Ana adres panelin açılış ekranına gider; girişten sonraki adresle aynı (login/actions.ts, AFTER_LOGIN_PATH).
// Oturum yoksa /records kişiyi giriş sayfasına yönlendirir (checkRecordsAccess).
export default function Home() {
  redirect("/records");
}
