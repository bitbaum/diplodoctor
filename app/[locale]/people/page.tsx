import { redirect } from "@/i18n/navigation";
import { toLocale } from "@/i18n/routing";
import { ROUTES } from "@/lib/routes";

/** People became Find care (/care). The old address keeps working. */
export default async function PeoplePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  redirect({ href: ROUTES.care, locale: toLocale(locale) });
}
