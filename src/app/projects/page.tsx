import type { Metadata } from "next";
import { Suspense } from "react";
import { ProjectsStage } from "@/components/projects/projects-stage";
import { PROJECTS } from "@/data/projects";
import { readProjectSlugFromSearch } from "@/lib/projects";

export const metadata: Metadata = {
  title: "projects — keytoheavensgate",
  description: "Explore keytoheavensgate Videos, its Windows companion and Sunwalk through screenshots, technical notes and source code.",
};

async function ProjectsFromSearch({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const initialSlug = readProjectSlugFromSearch(await searchParams) ?? PROJECTS[0]?.slug ?? null;
  return <ProjectsStage initialSlug={initialSlug} />;
}

export default function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<ProjectsStage />}>
      <ProjectsFromSearch searchParams={searchParams} />
    </Suspense>
  );
}
