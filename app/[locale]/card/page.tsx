import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { MedicalCard } from "@/components/MedicalCard";
import { shell } from "@/components/ui";
import { toLocale } from "@/i18n/routing";

type Params = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: toLocale(locale), namespace: "Card" });
  return { title: t("metaTitle") };
}

export default async function CardPage({ params }: Params) {
  const { locale } = await params;
  setRequestLocale(toLocale(locale));

  return (
    <main className={`${shell} py-8 sm:py-12`} data-private-card>
      <MedicalCard />
    </main>
  );
}
