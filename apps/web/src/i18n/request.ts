import { getRequestConfig } from "next-intl/server";
import { cookies } from "next/headers";

export default getRequestConfig(async () => {
  const cookieStore = await cookies();
  const cookieLang = cookieStore.get("cg_lang")?.value;
  const locale: "en" | "ar" =
    cookieLang === "ar" || cookieLang === "en" ? cookieLang : "en";

  const messages = (await import(`../../messages/${locale}.json`)).default;
  return { locale, messages };
});
