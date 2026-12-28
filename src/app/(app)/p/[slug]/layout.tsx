import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { AppError } from "@/lib/errors";
import { requireProjectMemberBySlug } from "@/server/authorization";

type ProjectLayoutProps = {
  children: ReactNode;
  params: Promise<{ slug: string }>;
};

export default async function ProjectLayout({
  children,
  params,
}: ProjectLayoutProps) {
  const { slug } = await params;

  let projectName = slug;
  let projectType = "PROJECT";
  let status = "ACTIVE";
  try {
    const ctx = await requireProjectMemberBySlug(slug);
    projectName = ctx.project.name;
    projectType = ctx.project.projectType;
    status = ctx.project.status;
  } catch (error) {
    if (
      error instanceof AppError &&
      (error.code === "NOT_FOUND" || error.code === "FORBIDDEN")
    ) {
      notFound();
    }
    throw error;
  }

  return (
    <div className="project-layout space-y-6">
      <header className="project-heading flex flex-wrap items-center justify-between gap-3 pb-1">
        <h1 className="font-heading text-xl text-foreground sm:text-2xl">
          {projectName}
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          <Badge className="border-transparent bg-success/10 text-success">
            {humanize(status)}
          </Badge>
          <span className="text-sm text-muted-foreground">
            {humanize(projectType)}
          </span>
        </div>
      </header>
      {children}
    </div>
  );
}

function humanize(value: string) {
  const text = value.replaceAll("_", " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}
