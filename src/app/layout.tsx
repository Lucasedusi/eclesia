import type { Metadata, Viewport } from "next";
import { Rubik } from "next/font/google";
import { APP_CONFIG } from "@/constants/app";
import { eklesiasDescription, eklesiasIcons } from "@/constants/brand-metadata";
import { SessionGuard } from "@/modules/auth/components/session-guard";
import { AppProviders } from "@/providers/app-providers";
import { WebVitals } from "@/components/observability/web-vitals";
import { Suspense } from "react";
import { BrowserTheme } from "@/components/layout/browser-theme";
import { sidebarPreferenceScript } from "@/components/layout/sidebar-preference";
import { MobileTransitionProvider } from "@/components/navigation/mobile-transition";
import "./globals.css";

const appFont = Rubik({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-app",
});

export const viewport: Viewport = { themeColor: "#ffffff" };

export const metadata: Metadata = {
  title: { default: APP_CONFIG.fullName, template: `%s | ${APP_CONFIG.name}` },
  applicationName: APP_CONFIG.name,
  icons: eklesiasIcons,
  appleWebApp: { capable: true, statusBarStyle: "default", title: APP_CONFIG.name },
  description: eklesiasDescription,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className={appFont.variable} suppressHydrationWarning>
        <script dangerouslySetInnerHTML={{ __html: sidebarPreferenceScript }} />
        <WebVitals />
        <MobileTransitionProvider>
          <AppProviders>
            <Suspense fallback={null}><SessionGuard /></Suspense>
            <Suspense fallback={children}>
              <BrowserTheme />
              {children}
            </Suspense>
          </AppProviders>
        </MobileTransitionProvider>
      </body>
    </html>
  );
}
