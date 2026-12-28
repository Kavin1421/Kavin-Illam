"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";

import {
  extractProjectSlug,
  isNavActive,
  projectNavItems,
} from "@/components/layout/nav-config";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { signOutAction } from "@/server/auth/sign-out";

export function AppHeader({
  user,
  onOpenMobileNav,
}: {
  user: { name?: string | null; email?: string | null };
  onOpenMobileNav: () => void;
}) {
  const pathname = usePathname();
  const slug = extractProjectSlug(pathname);
  const crumbs = buildBreadcrumbs(pathname, slug);
  const initials = (
    user.name?.trim()?.[0] ??
    user.email?.trim()?.[0] ??
    "K"
  ).toUpperCase();

  return (
    <header className="z-30 flex h-[var(--ki-header-height)] shrink-0 items-center gap-2 border-b border-border bg-background px-3 sm:gap-3 sm:px-6 lg:px-10 pt-[env(safe-area-inset-top)]">
      <button
        type="button"
        className="inline-flex size-10 items-center justify-center rounded-lg text-muted-foreground transition-ki-fast hover:bg-muted hover:text-foreground lg:hidden"
        onClick={onOpenMobileNav}
        aria-label="Open navigation"
      >
        <Menu className="size-5" />
      </button>

      <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
        <ol className="flex min-w-0 items-center gap-1.5 text-sm">
          {crumbs.map((crumb, index) => (
            <li
              key={`${index}-${crumb.label}-${crumb.href}`}
              className="flex min-w-0 items-center gap-1.5"
            >
              {index > 0 ? (
                <span className="shrink-0 text-muted-foreground/60">/</span>
              ) : null}
              {index === crumbs.length - 1 ? (
                <span className="truncate font-medium text-foreground">
                  {crumb.label}
                </span>
              ) : (
                <Link
                  href={crumb.href}
                  className="truncate text-muted-foreground transition-ki-fast hover:text-foreground"
                >
                  {crumb.label}
                </Link>
              )}
            </li>
          ))}
        </ol>
      </nav>

      <details className="relative">
        <summary
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            "h-11 cursor-pointer list-none gap-2 px-1.5 sm:px-2",
          )}
        >
          <span className="gradient-primary text-primary-foreground flex size-8 items-center justify-center rounded-full text-xs font-semibold">
            {initials}
          </span>
          <span className="hidden min-w-0 text-left sm:block">
            <span className="block max-w-[8rem] truncate text-sm font-medium text-foreground">
              {user.name ?? "Account"}
            </span>
            <span className="block max-w-[12rem] truncate text-xs text-muted-white">
              {user.email ?? "Signed in"}
            </span>
          </span>
        </summary>
        <div className="absolute right-0 z-50 mt-2 w-52 overflow-hidden rounded-xl border border-border bg-popover p-1 shadow-ki-lg">
          <Link
            href="/profile"
            className="block rounded-lg px-3 py-2 text-sm text-foreground transition-ki-fast hover:bg-muted"
          >
            Profile
          </Link>
          <Link
            href="/projects"
            className="block rounded-lg px-3 py-2 text-sm text-foreground transition-ki-fast hover:bg-muted"
          >
            Projects
          </Link>
          {slug ? (
            <Link
              href={`/p/${slug}/settings`}
              className="block rounded-lg px-3 py-2 text-sm text-foreground transition-ki-fast hover:bg-muted"
            >
              Project settings
            </Link>
          ) : null}
          <div className="my-1 border-t border-border" />
          <form action={signOutAction}>
            <button
              type="submit"
              className="w-full rounded-lg px-3 py-2 text-left text-sm text-destructive transition-ki-fast hover:bg-muted"
            >
              Sign out
            </button>
          </form>
        </div>
      </details>
    </header>
  );
}

function buildBreadcrumbs(pathname: string, slug: string | null) {
  if (!slug) {
    if (pathname.startsWith("/profile")) {
      return [
        { href: "/projects", label: "Workspace" },
        { href: "/profile", label: "Profile" },
      ];
    }
    if (pathname.startsWith("/projects/new")) {
      return [
        { href: "/projects", label: "Projects" },
        { href: "/projects/new", label: "New project" },
      ];
    }
    return [{ href: "/projects", label: "Projects" }];
  }

  const items = projectNavItems(slug);
  const active =
    items.find((item) => isNavActive(pathname, item.href, item.exact)) ??
    items[0];
  const projectHome = `/p/${slug}`;

  // Dashboard shares the project root href — avoid duplicate crumbs/keys.
  if (active.href === projectHome) {
    return [
      { href: "/projects", label: "Projects" },
      { href: projectHome, label: active.label },
    ];
  }

  return [
    { href: projectHome, label: "Project" },
    { href: active.href, label: active.label },
  ];
}
