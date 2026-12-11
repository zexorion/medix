import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Medix — السجل المرضي الذكي لمرضى القلب ومساعد الطبيب",
  description: "منصة طبية متكاملة لمرضى القلب تجمع بين QR المؤقت ومحرك الذكاء الاصطناعي ثلاثي الطبقات",
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("medix_theme");if(t==="dark"||t==="light"){document.documentElement.setAttribute("data-theme",t);}}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-bg-soft font-sans text-ink antialiased">
        {children}
      </body>
    </html>
  );
}
