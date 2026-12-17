import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { UYGULAMA_ADI } from "@gunluk/shared";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin", "latin-ext"], variable: "--font-jakarta", display: "swap" });

export const metadata: Metadata = {
  title: `${UYGULAMA_ADI} · Panel`,
};

// Tema boyamadan önce seçilir (yanıp sönme olmasın): kayıtlı tercih, yoksa sistem teması.
const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("panel-tema");if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme="light"}})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="tr" className={jakarta.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
