"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";

import {
  extractProjectSlug,
  globalNavGroups,
  isNavActive,
  platformAdminNavGroup,
  projectNavGroups,
  type ShellNavItem,
  type ShellProject,
} from "@/components/layout/nav-config";
import { SidebarProjectSwitcher } from "@/components/layout/project-switcher";
import { cn } from "@/lib/utils";

export type { ShellProject };

function NavLink({
  item,
  collapsed,
  onNavigate,
}: {
  item: ShellNavItem;
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const active = isNavActive(pathname, item.href, item.exact);
  const Icon = item.icon;
  const badge = item.badge && item.badge > 0 ? item.badge : null;

  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      title={collapsed ? item.label : undefined}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex min-h-10 items-center gap-3 rounded-md px-3 py-2 text-sm transition-ki-fast",
        "focus-visible:ring-2 focus-visible:ring-turmeric focus-visible:outline-none",
        collapsed && "justify-center px-2",
        active
          ? "bg-turmeric text-ink"
          : "text-white/90 hover:bg-white/10 hover:text-white",
      )}
    >
      <span className="relative shrink-0">
        <Icon
          className={cn(
            "size-[1.125rem] transition-ki-fast",
            active ? "text-ink" : "opacity-80",
          )}
        />
        {collapsed && badge ? (
          <span className="bg-turmeric text-ink absolute -top-1.5 -right-1.5 flex size-4 items-center justify-center rounded-full text-[9px] font-bold">
            {badge > 9 ? "9+" : badge}
          </span>
        ) : null}
      </span>
      {!collapsed ? (
        <>
          <span className={cn("min-w-0 flex-1 truncate", active && "font-semibold")}>
            {item.label}
          </span>
          {badge ? (
            <span className="bg-indigo-deep text-white rounded-full px-2 py-0.5 text-[11px] font-semibold">
              {badge}
            </span>
          ) : null}
        </>
      ) : null}
    </Link>
  );
}

function SidebarUserCard({
  user,
  role,
  projectStatus,
  collapsed,
}: {
  user: { name?: string | null; email?: string | null };
  role?: string | null;
  projectStatus?: string | null;
  collapsed?: boolean;
}) {
  const initials = (
    user.name?.trim()?.[0] ??
    user.email?.trim()?.[0] ??
    "K"
  ).toUpperCase();
  const label = user.name?.trim() || user.email || "Account";
  const roleLabel = role
    ? role.charAt(0) + role.slice(1).toLowerCase()
    : "Signed in";

  if (collapsed) {
    return (
      <div
        className="mx-auto flex size-10 items-center justify-center rounded-xl bg-white/10"
        title={`${label} · ${roleLabel}`}
      >
        <span className="relative">
          <span className="bg-white/15 text-white flex size-8 items-center justify-center rounded-full text-xs font-semibold">
            {initials}
          </span>
        </span>
      </div>
    );
  }

  return (
    <div className="px-2 py-1">
      <div className="flex items-center gap-2.5">
        <span className="relative shrink-0">
          <span className="bg-white/15 text-white flex size-9 items-center justify-center rounded-full text-xs font-semibold">
            {initials}
          </span>
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-white">{label}</p>
          <p className="truncate text-xs text-white/80">{roleLabel}</p>
        </div>
        {projectStatus ? (
          <span className="shrink-0 text-xs text-white/80 capitalize">
            {projectStatus.toLowerCase().replaceAll("_", " ")}
          </span>
        ) : null}
      </div>
    </div>
  );
}

export function AppSidebar({
  projects,
  user,
  collapsed,
  onToggleCollapsed,
  mobileOpen,
  onCloseMobile,
  canCreateProject = false,
  isSuperadmin = false,
  pendingAccessRequests = 0,
}: {
  projects: ShellProject[];
  user: { name?: string | null; email?: string | null };
  collapsed: boolean;
  onToggleCollapsed: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  canCreateProject?: boolean;
  isSuperadmin?: boolean;
  pendingAccessRequests?: number;
}) {
  const pathname = usePathname();
  const slug = extractProjectSlug(pathname);
  const groups = [
    ...(slug ? projectNavGroups(slug) : globalNavGroups),
    ...(isSuperadmin ? [platformAdminNavGroup(pendingAccessRequests)] : []),
  ];
  const current = projects.find((project) => project.slug === slug) ?? null;

  const body = (
    <div className="flex h-full flex-col">
      <div
        className={cn(
          "flex items-center gap-3 px-4 pt-6 pb-4",
          collapsed && "justify-center px-2",
        )}
      >
        <Link
          href={slug ? `/p/${slug}` : "/projects"}
          onClick={onCloseMobile}
          className="flex min-w-0 items-center gap-3 rounded-lg focus-visible:ring-2 focus-visible:ring-turmeric focus-visible:outline-none"
        >
          <span className="bg-turmeric text-ink flex size-10 shrink-0 items-center justify-center rounded-t-full rounded-b-sm">
            <Home className="size-4" aria-hidden />
            <span className="sr-only">Kavin Illam</span>
          </span>
          {!collapsed ? (
            <span className="min-w-0">
              <span className="font-heading block truncate text-2xl text-white">
                Kavin Illam
              </span>
            </span>
          ) : null}
        </Link>
      </div>

      <div
        className={cn(
          "border-b border-sidebar-border px-3 py-3",
          collapsed && "px-2",
        )}
      >
        <SidebarProjectSwitcher
          projects={projects}
          currentSlug={slug}
          collapsed={collapsed}
          onNavigate={onCloseMobile}
          canCreateProject={canCreateProject}
          isSuperadmin={isSuperadmin}
          pendingAccessRequests={pendingAccessRequests}
        />
      </div>

      <nav
        className={cn(
          "flex-1 space-y-4 overflow-y-auto px-3 py-4",
          collapsed && "space-y-2 px-2",
        )}
        aria-label={slug ? "Project" : "Application"}
      >
        {groups.map((group) => (
          <div key={group.id} className="space-y-0.5">
            {!collapsed ? (
              <p className="mb-1.5 px-2 text-xs font-medium text-white/75">
                {group.label}
              </p>
            ) : (
              <div
                className="mx-auto mb-1 h-px w-6 bg-sidebar-border/80"
                aria-hidden
              />
            )}
            {group.items.map((item) => (
              <NavLink
                key={item.href}
                item={item}
                collapsed={collapsed}
                onNavigate={onCloseMobile}
              />
            ))}
          </div>
        ))}
      </nav>

      <div
        className={cn(
          "mt-auto space-y-3 border-t border-sidebar-border p-3",
          collapsed && "px-2",
        )}
      >
        <SidebarUserCard
          user={user}
          role={current?.role}
          projectStatus={current?.status}
          collapsed={collapsed}
        />

        <button
          type="button"
          onClick={onToggleCollapsed}
          className={cn(
            "hidden w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-sidebar-foreground/70 transition-ki-fast hover:bg-white/[0.05] hover:text-white focus-visible:ring-2 focus-visible:ring-turmeric focus-visible:outline-none lg:flex",
            collapsed && "justify-center px-2",
          )}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-pressed={collapsed}
        >
          {collapsed ? (
            <PanelLeftOpen className="size-4" />
          ) : (
            <>
              <PanelLeftClose className="size-4" />
              <span>Collapse</span>
            </>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={cn(
          "app-sidebar sticky top-0 hidden h-svh shrink-0 text-sidebar-foreground transition-[width] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] lg:flex lg:flex-col",
          "bg-sidebar",
          collapsed
            ? "w-[var(--ki-sidebar-collapsed)]"
            : "w-[var(--ki-sidebar-width)]",
        )}
        aria-label="Primary"
      >
        {body}
      </aside>

      {mobileOpen ? (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation"
        >
          <button
            type="button"
            className="animate-in fade-in absolute inset-0 bg-black/50 backdrop-blur-[2px] duration-200"
            aria-label="Close navigation"
            onClick={onCloseMobile}
          />
          <aside className="app-sidebar animate-in slide-in-from-left absolute inset-y-0 left-0 flex w-[min(85%,18rem)] flex-col bg-sidebar text-sidebar-foreground shadow-ki-lg duration-200">
            <div className="flex items-center justify-between border-b border-sidebar-border px-3 py-2">
              <span className="font-heading text-sm text-white">Menu</span>
              <button
                type="button"
                onClick={onCloseMobile}
                className="rounded-lg p-2 text-sidebar-foreground/80 transition-ki-fast hover:bg-white/[0.05] focus-visible:ring-2 focus-visible:ring-turmeric focus-visible:outline-none"
                aria-label="Close"
              >
                <X className="size-5" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">{body}</div>
          </aside>
        </div>
      ) : null}
    </>
  );
}
