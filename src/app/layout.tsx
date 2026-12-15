import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { headers } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import { formatLocale } from "@/i18n/formats";
import { RegionProvider } from "@/i18n/RegionProvider";
import { Inter, Inter_Tight } from "next/font/google";
import { MotionProvider } from "@/components/ui/MotionProvider";
import { ServiceWorkerRegister } from "@/features/pwa/components/ServiceWorkerRegister";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const interTight = Inter_Tight({
  subsets: ["latin"],
  variable: "--font-inter-tight",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return {
    title: { default: "Daybook", template: "%s · Daybook" },
    description: t("description"),
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#00463c" },
    { media: "(prefers-color-scheme: dark)", color: "#0d1513" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

/**
 * Applies the saved theme before the first paint, so a dark-mode user never
 * sees a white flash. Kept tiny and free of user data; it only reads one
 * localStorage key written by ThemeToggle.
 */
const themeScript = `try{var t=localStorage.getItem("daybook-theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // The page's language follows the person's choice (DB-161), so screen
  // readers read it with the right voice.
  const locale = await getLocale();
  // Dates and times follow the browser's region in that language (DB-162).
  const region = formatLocale(locale, (await headers()).get("accept-language"));
  return (
    <html
      lang={locale}
      className={`${inter.variable} ${interTight.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <NextIntlClientProvider>
          <RegionProvider region={region}>
            <MotionProvider>{children}</MotionProvider>
            <ServiceWorkerRegister />
          </RegionProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
