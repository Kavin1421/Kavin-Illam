import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  Banknote,
  CheckSquare,
  FileUp,
  Flag,
  FolderOpen,
  HandCoins,
  Plus,
  Receipt,
  Wallet,
} from "lucide-react";

import {
  AnimatedPercent,
} from "@/components/dashboard/animated-money";
import { MetricCard } from "@/components/dashboard/metric-card";
import { ContractSplitMark } from "@/components/finance/contract-split-mark";
import { MonthlySpendChart } from "@/components/dashboard/monthly-chart";
import { ProgressBar } from "@/components/dashboard/progress-bar";
import { SpendDonut } from "@/components/dashboard/spend-charts";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { formatDate, formatDateTime } from "@/lib/dates";
import { formatInrFromPaise } from "@/lib/money";
import { cn } from "@/lib/utils";
import { getProjectDashboard } from "@/server/dashboard/service";

export const metadata: Metadata = {
  title: "Dashboard",
};

function greetingForNow(now = new Date()) {
  const hour = Number(
    new Intl.DateTimeFormat("en-IN", {
      hour: "numeric",
      hour12: false,
      timeZone: "Asia/Kolkata",
    }).format(now),
  );
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function statusTone(status: string) {
  switch (status) {
    case "PAID":
    case "COMPLETED":
    case "APPROVED":
      return "border-transparent bg-success/10 text-success";
    case "PENDING":
    case "CHANGES_REQUESTED":
    case "IN_PROGRESS":
      return "border-warning/30 bg-warning/15 text-warning";
    case "REJECTED":
    case "OVERDUE":
    case "CANCELLED":
      return "border-destructive/30 bg-destructive/15 text-destructive";
    case "UPCOMING":
      return "border-border bg-muted text-muted-white";
    default:
      return "border-border bg-muted text-muted-white";
  }
}

function humanizeStatus(status: string) {
  const text = status.replaceAll("_", " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export default async function ProjectDashboardPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await getProjectDashboard(slug);
  const { summary, project, milestoneProgress } = data;

  const nextMilestone = data.upcomingMilestones[0] ?? null;
  const attentionEmpty =
    data.pendingRequests.length === 0 &&
    data.approvedToPay.length === 0 &&
    data.overdueTasks.length === 0 &&
    data.expiringDocuments.length === 0;

  const quickActions = [
    data.permissions.canCreateFinance
      ? {
          href: `/p/${slug}/finance/new`,
          label: "Add expense",
          icon: Plus,
        }
      : null,
    {
      href: `/p/${slug}/payment-requests/new`,
      label: "Payment request",
      icon: Receipt,
    },
    {
      href: `/p/${slug}/documents/new`,
      label: "Upload document",
      icon: FileUp,
    },
    {
      href: `/p/${slug}/tasks/new`,
      label: "Add task",
      icon: CheckSquare,
    },
    {
      href: `/p/${slug}/advances/new`,
      label: "Record advance",
      icon: HandCoins,
    },
    {
      href: `/p/${slug}/reports`,
      label: "View reports",
      icon: Wallet,
    },
  ].filter(Boolean) as Array<{
    href: string;
    label: string;
    icon: typeof Plus;
  }>;

  const spentOfBudgetBps =
    summary.planned > 0
      ? Math.round((summary.spent * 10_000) / summary.planned)
      : 0;

  return (
    <div className="house-dashboard space-y-6">
      <section className="house-panel grid md:grid-cols-[1.1fr_0.9fr]">
        <div className="flex min-w-0 flex-col justify-center gap-6 p-6 sm:p-8 lg:p-10">
          <div className="space-y-4">
            <h1 className="house-title">{project.name}</h1>
            <p className="max-w-lg text-base leading-relaxed text-white/90">
              {greetingForNow()}. Here are the shared construction progress and
              finances for your project.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {data.permissions.canCreateFinance ? (
              <Link
                href={`/p/${slug}/finance/new`}
                className={cn(
                  buttonVariants(),
                  "bg-turmeric text-ink hover:bg-[#f7d97e]",
                )}
              >
                Add expense
              </Link>
            ) : null}
            <Link
              href={`/p/${slug}/budget`}
              className={cn(
                buttonVariants({ variant: "outline" }),
                "border-white/50 bg-transparent text-white hover:border-white hover:bg-white/10",
              )}
            >
              View budget
            </Link>
          </div>
        </div>

        <div className="px-6 pt-0 sm:px-8 md:py-6 md:pr-6 md:pl-0">
          <div className="house-doorway h-48 sm:h-64 md:h-full md:min-h-[20rem]">
            <Image
              src="/brand/home-hero.jpg"
              alt="Architectural render of a modern home"
              fill
              sizes="(min-width: 1024px) 40vw, (min-width: 768px) 45vw, 100vw"
              loading="eager"
              fetchPriority="high"
              className="object-cover object-[65%_15%]"
            />
          </div>
        </div>

        <div className="mx-6 mt-6 border-t border-white/20 py-5 sm:mx-8 md:col-span-2 md:mt-0 lg:mx-10">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <div className="flex items-baseline gap-3">
              <p className="font-heading font-tabular text-3xl text-white">
                <AnimatedPercent value={milestoneProgress.percent} />
              </p>
              <p className="text-sm font-medium text-white">
                Construction progress
              </p>
            </div>
            <ProgressBar
              value={milestoneProgress.percent}
              trackClassName="bg-white/20"
              fillClassName="bg-turmeric"
              className="order-last min-w-32 flex-1 basis-full sm:order-none sm:basis-0"
            />
            <p className="text-sm text-white/90">
              {milestoneProgress.completed} of {milestoneProgress.total}{" "}
              milestones completed
              {nextMilestone?.targetDate
                ? `, next due ${formatDate(nextMilestone.targetDate)}`
                : ""}
            </p>
          </div>
        </div>
      </section>

      {/* Metrics */}
      <section className="dashboard-ledger">
        <MetricCard
          label="Total project budget"
          paise={summary.planned}
          hint="Planned / estimated"
        />
        <MetricCard
          label="Contract spent"
          paise={summary.spent}
          hint={
            summary.planned > 0
              ? `${(spentOfBudgetBps / 100).toFixed(1)}% of budget, excluding outside expenses`
              : "Expenses and advances"
          }
        />
        <MetricCard
          label="Out of contract"
          paise={summary.outOfContractSpent}
          hint={
            summary.outOfContractCount > 0
              ? `${summary.outOfContractCount} payment${summary.outOfContractCount === 1 ? "" : "s"} kept off the contract`
              : "Nothing kept outside the contract"
          }
        />
        <MetricCard
          label="Outstanding advances"
          paise={summary.outstandingAdvances}
          hint={`${data.advanceRows.length} open advance${data.advanceRows.length === 1 ? "" : "s"}`}
        />
        <MetricCard
          label="Open commitments"
          paise={summary.committed}
          hint={`${summary.pendingRequestCount} pending, ${summary.approvedToPayCount} to pay`}
        />
      </section>

      {data.outOfContractItems.length > 0 ? (
        <section className="surface-card overflow-hidden rounded-xl">
          <div className="flex flex-col gap-3 border-b border-border px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="min-w-0">
              <h3 className="text-section">Expenses outside the contract</h3>
            </div>
            <p className="w-fit rounded-full border border-amber-300/25 bg-amber-400/10 px-3 py-1 font-tabular text-sm font-semibold text-amber-900">
              {formatInrFromPaise(summary.outOfContractSpent)}
            </p>
          </div>
          <ul
            className={cn(
              "grid gap-3 p-3 sm:p-4",
              data.outOfContractItems.length > 1 && "md:grid-cols-2",
            )}
          >
            {data.outOfContractItems.map((item) => (
              <li key={item.id} className="min-w-0">
                <Link
                  href={`/p/${slug}/finance/${item.id}`}
                  className="flex h-full flex-col gap-3 rounded-md bg-muted p-4 transition-ki-fast hover:bg-secondary sm:flex-row sm:items-center sm:justify-between"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-foreground">
                      {item.title}
                    </span>
                    <span className="mt-1 block text-xs text-muted-white">
                      {formatDate(item.at)}
                    </span>
                    <ContractSplitMark row={item} />
                  </span>
                  <span className="shrink-0 font-tabular text-base font-semibold text-foreground sm:text-right">
                    {formatInrFromPaise(item.amount)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Charts + milestones */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-12 xl:gap-5">
        <div className="surface-card space-y-4 p-4 sm:p-5 lg:col-span-2 xl:col-span-6">
          <div>
            <h3 className="text-section">Spending overview</h3>
            <p className="mt-1 text-sm text-muted-white">
              Monthly spending and commitments
            </p>
          </div>
          <MonthlySpendChart
            series={data.monthlySpend}
            year={data.monthlySpendYear}
          />
        </div>

        <div className="surface-card min-w-0 space-y-4 p-4 sm:p-5 xl:col-span-3">
          <div className="flex items-end justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-section">Expense by category</h3>
              <p className="mt-1 text-sm text-muted-white">
                Shared expenses
              </p>
            </div>
            <Link
              href={`/p/${slug}/finance`}
              className="text-sm text-mint hover:text-mint-light"
            >
              Ledger
            </Link>
          </div>
          <SpendDonut slices={data.topSpend} totalPaise={summary.spent} />
        </div>

        <div className="surface-card min-w-0 space-y-4 p-4 sm:p-5 xl:col-span-3">
          <div className="flex items-end justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-section">Upcoming milestones</h3>
              <p className="mt-1 text-sm text-muted-white">Build roadmap</p>
            </div>
            <Link
              href={`/p/${slug}/milestones`}
              className="shrink-0 text-sm whitespace-nowrap text-mint hover:text-mint-light"
              aria-label="View all milestones"
            >
              View all
            </Link>
          </div>
          {milestoneProgress.timeline.length === 0 ? (
            <p className="text-sm text-muted-white">No milestones yet.</p>
          ) : (
            <ol className="relative ml-3 space-y-0 border-l border-border">
              {milestoneProgress.timeline.map((ms) => {
                const done = ms.status === "COMPLETED";
                const current = ms.status === "IN_PROGRESS";
                return (
                  <li key={ms.id} className="relative pb-4 pl-5 last:pb-0">
                    <span
                      aria-hidden
                      className={cn(
                        "absolute top-1 -left-[5px] size-2.5 rounded-full",
                        done &&
                          "bg-success",
                        current &&
                          "bg-cyan",
                        !done && !current && "bg-[#8b95a8]",
                      )}
                    />
                    <Link href={`/p/${slug}/milestones/${ms.id}`} className="block min-w-0">
                      <p className="text-sm leading-snug font-medium text-foreground">
                        {ms.title}
                      </p>
                      <Badge className={cn("mt-1", statusTone(ms.status))}>
                        {humanizeStatus(ms.status)}
                      </Badge>
                    </Link>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </section>

      {/* Transactions · Attention · Quick actions */}
      <section className="grid gap-6 pt-2 lg:grid-cols-12 lg:gap-8">
        <div className="dashboard-section space-y-4 border-t border-input pt-5 lg:col-span-5">
          <div className="flex items-end justify-between gap-2">
            <div>
              <h3 className="text-section">Recent transactions</h3>
              <p className="mt-1 text-sm text-muted-white">
                Latest shared ledger activity
              </p>
            </div>
            <Link
              href={`/p/${slug}/finance`}
              className="text-sm text-mint hover:text-mint-light"
            >
              All
            </Link>
          </div>
          {data.recentTransactions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border px-4 py-8 text-center">
              <p className="text-sm text-muted-white">
                No project expenses yet.
              </p>
              {data.permissions.canCreateFinance ? (
                <Link
                  href={`/p/${slug}/finance/new`}
                  className={cn(buttonVariants({ size: "sm" }), "mt-3")}
                >
                  Add expense
                </Link>
              ) : null}
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {data.recentTransactions.map((tx) => (
                <li key={tx.id}>
                  <Link
                    href={`/p/${slug}/finance/${tx.id}`}
                    className="flex items-center gap-3 px-1 py-3 transition-ki-fast hover:bg-card"
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-primary">
                      <Banknote className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-foreground">
                        {tx.title}
                      </span>
                      <span className="block text-xs text-muted-white">
                        {tx.categoryName} · {formatDate(tx.at)}
                      </span>
                      <ContractSplitMark row={tx} />
                    </span>
                    <span className="text-right">
                      <span className="block font-tabular text-sm text-foreground">
                        {formatInrFromPaise(tx.amount)}
                      </span>
                      <Badge className={cn("mt-1", statusTone(tx.status))}>
                        {humanizeStatus(tx.status)}
                      </Badge>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="dashboard-section space-y-4 border-t border-input pt-5 lg:col-span-4">
          <div className="flex items-center gap-2">
            <div>
              <h3 className="text-section">Needs attention</h3>
              <p className="text-sm text-muted-white">
                Requests, overdue work, expiries
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {attentionEmpty ? (
              <p className="py-3 text-sm text-muted-white">
                No pending requests, overdue tasks, or expiring documents.
              </p>
            ) : null}

            {data.pendingRequests.map((req) => (
              <Link
                key={req.id}
                href={`/p/${slug}/payment-requests/${req.id}`}
                className="block border-b border-border py-3 transition-ki-fast last:border-0 hover:bg-card"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">{req.title}</p>
                    <p className="text-sm text-muted-white">
                      {formatInrFromPaise(req.amount)}
                    </p>
                  </div>
                  <Badge className={statusTone("PENDING")}>Pending</Badge>
                </div>
              </Link>
            ))}

            {data.approvedToPay.map((req) => (
              <Link
                key={req.id}
                href={`/p/${slug}/payment-requests/${req.id}`}
                className="block border-b border-border py-3 transition-ki-fast last:border-0 hover:bg-card"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">{req.title}</p>
                    <p className="text-sm text-muted-white">
                      Ready to pay · {formatInrFromPaise(req.amount)}
                    </p>
                  </div>
                  <Badge className={statusTone("APPROVED")}>Approved</Badge>
                </div>
              </Link>
            ))}

            {data.overdueTasks.map((task) => (
              <Link
                key={task.id}
                href={`/p/${slug}/tasks/${task.id}`}
                className="block border-b border-border py-3 transition-ki-fast last:border-0 hover:bg-card"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">{task.title}</p>
                    <p className="text-sm text-muted-white">
                      Overdue
                      {task.dueDate ? ` · ${formatDate(task.dueDate)}` : ""}
                    </p>
                  </div>
                  <Badge className={statusTone("OVERDUE")}>Task</Badge>
                </div>
              </Link>
            ))}

            {data.expiringDocuments.map((doc) => (
              <Link
                key={doc.id}
                href={`/p/${slug}/documents/${doc.id}`}
                className="block border-b border-border py-3 transition-ki-fast last:border-0 hover:bg-card"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">{doc.title}</p>
                    <p className="text-sm text-muted-white">
                      Expires{" "}
                      {doc.expiryDate ? formatDate(doc.expiryDate) : "soon"}
                    </p>
                  </div>
                  <Badge className={statusTone("PENDING")}>Expiring</Badge>
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="dashboard-section space-y-4 border-t border-input pt-5 lg:col-span-3">
          <div>
            <h3 className="text-section">Quick actions</h3>
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1 lg:grid-cols-1">
            {quickActions.map((action) => {
              const Icon = action.icon;
              return (
                <Link
                  key={action.href}
                  href={action.href}
                  className="flex items-center gap-2.5 rounded-md px-2 py-2 text-primary transition-ki-fast hover:bg-secondary"
                >
                  <Icon className="size-4 shrink-0" aria-hidden />
                  <span className="text-sm font-medium leading-snug text-foreground">
                    {action.label}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Advances + Documents */}
      <section className="grid gap-6 lg:grid-cols-2 lg:gap-8">
        <div className="dashboard-section space-y-4 border-t border-input pt-5">
          <div className="flex items-end justify-between gap-2">
            <div>
              <h3 className="text-section">Outstanding advances</h3>
              <p className="mt-1 text-sm text-muted-white">
                Amounts not yet settled
              </p>
            </div>
            <Link
              href={`/p/${slug}/advances`}
              className="text-sm text-mint hover:text-mint-light"
            >
              All
            </Link>
          </div>
          {data.advanceRows.length === 0 ? (
            <p className="text-sm text-muted-white">No open advances.</p>
          ) : (
            <div className="space-y-3">
              {data.advanceRows.map((advance) => {
                const utilized =
                  advance.originalAmount > 0
                    ? Math.min(
                        100,
                        Math.round(
                          ((advance.originalAmount - advance.outstanding) *
                            100) /
                            advance.originalAmount,
                        ),
                      )
                    : 0;
                return (
                  <Link
                    key={advance.id}
                    href={`/p/${slug}/advances/${advance.id}`}
                    className="block border-b border-border py-3 transition-ki-fast last:border-0 hover:bg-card"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-medium text-foreground">
                          {advance.recipientName ?? advance.advanceNumber}
                        </p>
                        <p className="font-mono text-xs text-muted-white">
                          {advance.advanceNumber}
                        </p>
                      </div>
                      <p className="text-right">
                        <span className="block font-tabular text-sm text-foreground">
                          {formatInrFromPaise(advance.outstanding)}
                        </span>
                        <span className="text-xs text-muted-white">
                          remaining
                        </span>
                      </p>
                    </div>
                    <div className="mt-3 space-y-1.5">
                      <div className="flex justify-between text-xs text-muted-white">
                        <span>{utilized}% utilized</span>
                        <span>
                          of {formatInrFromPaise(advance.originalAmount)}
                        </span>
                      </div>
                      <ProgressBar value={utilized} />
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        <div className="dashboard-section space-y-4 border-t border-input pt-5">
          <div className="flex items-end justify-between gap-2">
            <div>
              <h3 className="text-section">Documents</h3>
              <p className="mt-1 text-sm text-muted-white">
                Recent project files
              </p>
            </div>
            <Link
              href={`/p/${slug}/documents`}
              className="text-sm text-mint hover:text-mint-light"
            >
              Library
            </Link>
          </div>
          {data.recentDocuments.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border px-4 py-8 text-center">
              <p className="text-sm text-muted-white">
                No documents uploaded yet.
              </p>
              <Link
                href={`/p/${slug}/documents/new`}
                className={cn(buttonVariants({ size: "sm" }), "mt-3")}
              >
                Upload document
              </Link>
            </div>
          ) : (
            <ul className="space-y-2">
              {data.recentDocuments.map((doc) => (
                <li key={doc.id}>
                  <Link
                    href={`/p/${slug}/documents/${doc.id}`}
                    className="flex items-center gap-3 border-b border-border py-3 transition-ki-fast hover:bg-card"
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-primary">
                      <FolderOpen className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-foreground">
                        {doc.title}
                      </span>
                      <span className="block text-xs text-muted-white">
                        {doc.category.replaceAll("_", " ")} ·{" "}
                        {formatDate(doc.at)}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Activity */}
      <section className="dashboard-section space-y-4 border-t border-input pt-5">
        <div>
          <h3 className="text-section">Recent activity</h3>
        </div>
        {data.activity.length === 0 ? (
          <p className="text-sm text-muted-white">No activity yet.</p>
        ) : (
          <ul className="divide-y divide-border">
            {data.activity.map((item) => (
              <li key={item.id}>
                <Link
                  href={item.href}
                  className="flex flex-wrap items-start justify-between gap-2 py-3 transition-ki-fast hover:bg-card"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-mint">
                      <Flag className="size-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-medium text-foreground">
                        {item.title}
                      </p>
                      <p className="text-sm text-muted-white">
                        {item.kind.replaceAll("_", " ")} · {item.subtitle}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs font-tabular text-muted-white">
                    {formatDateTime(item.at)}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
