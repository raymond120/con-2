import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { NextIntlClientProvider } from "next-intl";

export default async function AccountLayout({ children }: { children: ReactNode }) {
  const cookieStore = await cookies();
  const lang = cookieStore.get("cg_lang")?.value === "ar" ? "ar" : "en";
  const messages = (await import(`../../../messages/${lang}.json`)).default;
  const dir = lang === "ar" ? "rtl" : "ltr";
  return (
    <NextIntlClientProvider locale={lang} messages={messages}>
      <div dir={dir} className="min-h-screen bg-background text-foreground">
        {children}
      </div>
    </NextIntlClientProvider>
  );
}
