import type { Metadata } from "next";
import Link from "next/link";
import { Home } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatInrFromPaise } from "@/lib/money";
import { cn } from "@/lib/utils";
import {
  countPendingAccessRequests,
  listMyAccessRequests,
} from "@/server/access-requests/service";
import { requireAuthenticatedUser } from "@/server/auth/session";
import { resolveIsSuperadmin } from "@/server/auth/superadmin";
import {
  listMyProjects,
  userCanCreateProject,
} from "@/server/projects/service";

export const metadata: Metadata = {
  title: "Projects",
};

export default async function ProjectsPage() {
  const user = await requireAuthenticatedUser();
  const isSuperadmin = await resolveIsSuperadmin({
    id: user.id,
    email: user.email,
  });
  const [projects, canCreate, pendingCount, myRequests] = await Promise.all([
    listMyProjects(),
    userCanCreateProject(user.id),
    countPendingAccessRequests(),
    isSuperadmin ? Promise.resolve([]) : listMyAccessRequests(),
  ]);

  const pendingMine = myRequests.filter((r) => r.status === "PENDING").length;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8">
      {isSuperadmin && pendingCount > 0 ? (
        <Card className="border-cta/30 bg-cta/10">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
            <div>
              <CardTitle className="text-base">
                {pendingCount} access request{pendingCount === 1 ? "" : "s"}{" "}
                waiting
              </CardTitle>
              <CardDescription>
                Open Access requests in the sidebar to approve or reject.
              </CardDescription>
            </div>
            <Link href="/admin/access-requests" className={cn(buttonVariants())}>
              Review now
            </Link>
          </CardHeader>
        </Card>
      ) : null}

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-display">Projects</h1>
          <p className="text-muted-foreground text-sm">
            Each project keeps finance, documents, and members isolated.
            {isSuperadmin
              ? " You are the platform superadmin."
              : " New workspaces require superadmin approval."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isSuperadmin ? (
            <Link
              href="/admin/access-requests"
              className={cn(buttonVariants({ variant: "outline" }))}
            >
              Access requests
              {pendingCount > 0 ? ` (${pendingCount})` : ""}
            </Link>
          ) : (
            <Link
              href="/projects/request"
              className={cn(buttonVariants({ variant: "outline" }))}
            >
              Request access
              {pendingMine > 0 ? ` (${pendingMine})` : ""}
            </Link>
          )}
          {canCreate ? (
            <Link href="/projects/new" className={cn(buttonVariants())}>
              New project
            </Link>
          ) : null}
        </div>
      </div>

      {projects.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>No projects yet</CardTitle>
            <CardDescription>
              {canCreate
                ? "Create the first construction project, or approve access requests from users."
                : "You are not on a project yet. Request to join an existing one, request a new project, or wait for an invitation."}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {canCreate ? (
              <Link href="/projects/new" className={cn(buttonVariants())}>
                Create project
              </Link>
            ) : (
              <Link href="/projects/request" className={cn(buttonVariants())}>
                Request access
              </Link>
            )}
            {isSuperadmin ? (
              <Link
                href="/admin/access-requests"
                className={cn(buttonVariants({ variant: "outline" }))}
              >
                Review requests
              </Link>
            ) : null}
          </CardContent>
        </Card>
      ) : (
        <ul className="surface-card divide-y divide-border overflow-hidden">
          {projects.map((project) => (
            <li key={project.id}>
              <Link
                href={`/p/${project.slug}`}
                className="grid gap-4 p-5 transition-ki-fast hover:bg-muted focus-visible:-outline-offset-2 sm:grid-cols-[1fr_auto] sm:items-center sm:p-6"
              >
                <div className="flex min-w-0 items-center gap-4">
                  <span
                    aria-hidden
                    className="flex h-14 w-11 shrink-0 items-center justify-center rounded-t-full rounded-b-sm bg-indigo text-turmeric"
                  >
                    <Home className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-heading text-2xl break-words">
                      {project.name}
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {humanize(project.projectType)},{" "}
                      {humanize(project.status).toLowerCase()}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 sm:justify-end">
                  <p className="font-tabular text-sm font-medium">
                    {project.estimatedBudget != null
                      ? `Budget ${formatInrFromPaise(project.estimatedBudget)}`
                      : "No budget set"}
                  </p>
                  <Badge variant="secondary">{humanize(project.role)}</Badge>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {!canCreate ? (
        <p className="text-muted-foreground text-sm">
          Only the platform superadmin can create projects automatically. Use{" "}
          <Link href="/projects/request" className="underline">
            Request access
          </Link>{" "}
          to join an existing project or propose a new one.
        </p>
      ) : null}
    </div>
  );
}

function humanize(value: string) {
  const text = value.replaceAll("_", " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}
