import type { Metadata } from "next";
import { Rubik } from "next/font/google";
import { APP_CONFIG } from "@/constants/app";
import { AppProviders } from "@/providers/app-providers";
import { WebVitals } from "@/components/observability/web-vitals";
import { Suspense } from "react";
import { FinanceBrowserTheme } from "@/modules/finance/components/finance-browser-theme";
import "./globals.css";

const appFont = Rubik({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-app",
});

export const metadata: Metadata = {
  title: APP_CONFIG.name,
  description: APP_CONFIG.description,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className={appFont.variable} suppressHydrationWarning>
        <Suspense fallback={null}><FinanceBrowserTheme /></Suspense>
        <WebVitals />
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
