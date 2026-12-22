import type { Metadata } from "next";
import localFont from "next/font/local";
import { UYGULAMA_ADI } from "@gunluk/shared";
import "./globals.css";

// Marka fontu: THICCCBOI (divizyon.org ile aynı). SIL Open Font License 1.1; lisans: ./fonts/thicccboi/OFL.txt
const brandFont = localFont({
  src: [
    { path: "./fonts/thicccboi/THICCCBOI-Regular.woff2", weight: "400", style: "normal" },
    { path: "./fonts/thicccboi/THICCCBOI-Medium.woff2", weight: "500", style: "normal" },
    { path: "./fonts/thicccboi/THICCCBOI-Bold.woff2", weight: "700", style: "normal" },
    { path: "./fonts/thicccboi/THICCCBOI-Black.woff2", weight: "900", style: "normal" },
  ],
  variable: "--font-brand",
  display: "swap",
});

export const metadata: Metadata = {
  title: `${UYGULAMA_ADI} · Panel`,
};

// Tema boyamadan önce seçilir (yanıp sönme olmasın): kayıtlı tercih, yoksa sistem teması.
const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("panel-tema");if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme="light"}})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="tr" className={brandFont.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
