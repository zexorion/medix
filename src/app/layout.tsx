import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Medix — السجل المرضي الذكي لمرضى القلب ومساعد الطبيب",
  description: "منصة طبية متكاملة لمرضى القلب تجمع بين QR المؤقت ومحرك الذكاء الاصطناعي ثلاثي الطبقات",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body className="min-h-screen bg-bg-soft font-sans text-ink antialiased">
        {children}
      </body>
    </html>
  );
}
