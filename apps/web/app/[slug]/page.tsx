import { notFound } from "next/navigation";
import { Documentation } from "@/components/documentation";
import { pages, type Slug } from "@/lib/docs";

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(pages)
    .filter((slug) => slug !== "voice-agent")
    .map((slug) => ({ slug }));
}
type Route = { params: Promise<{ slug: Slug }> };

export async function generateMetadata({ params }: Route) {
  const { slug } = await params;
  return { title: pages[slug]?.title };
}

export default async function Page({ params }: Route) {
  const { slug } = await params;
  if (!Object.hasOwn(pages, slug)) notFound();
  const live =
    process.env.NODE_ENV === "development" && !!process.env.GNANI_API_KEY;
  return <Documentation slug={slug} live={live} />;
}
