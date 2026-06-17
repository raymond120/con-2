import type { Metadata } from "next";
import { Inter, Instrument_Serif, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { cookies } from "next/headers";
import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
  weight: ["300", "400", "500", "600", "700"],
});

const display = Instrument_Serif({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
  weight: "400",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_WEB_URL ?? "http://localhost:3001"),
  title: {
    default: "Conserige · Operations",
    template: "%s · Conserige",
  },
  description:
    "Internal operations console for the Conserige luxury concierge platform.",
  applicationName: "Conserige",
  openGraph: {
    title: "Conserige",
    description: "Concierge intelligence — quietly elegant operations for luxury service.",
    images: [{ url: "/brand/og.png", width: 1200, height: 630, alt: "Conserige" }],
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "Conserige",
    description: "Concierge intelligence — quietly elegant operations for luxury service.",
    images: ["/brand/og.png"],
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const lang = (cookieStore.get("cg_lang")?.value ?? "en") as "en" | "ar";
  const dir = lang === "ar" ? "rtl" : "ltr";

  let messages: Record<string, unknown> = {};
  try {
    messages = (await import(`../../messages/${lang}.json`)).default;
  } catch {
    messages = (await import("../../messages/en.json")).default;
  }

  return (
    <html
      lang={lang}
      dir={dir}
      className={`${inter.variable} ${display.variable} ${mono.variable}`}
      suppressHydrationWarning
    >
      <body>
        <NextIntlClientProvider locale={lang} messages={messages}>
          <Providers>{children}</Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
