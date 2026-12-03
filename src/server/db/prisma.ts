import { PrismaClient } from "@prisma/client";

import { env } from "@/config/env";
import { rewriteSoftDeleteArgs } from "@/server/db/soft-delete";

/**
 * Bump when adding Prisma models so Next.js HMR does not keep a stale
 * global client missing new delegates.
 */
/** Bump after `prisma generate` so HMR drops the in-memory client. */
const PRISMA_CLIENT_REV = 18;

type PrismaClientExtended = ReturnType<typeof createPrismaClient>;

const globalForPrisma = globalThis as unknown as {
  __kiPrisma?: PrismaClientExtended;
  __kiPrismaRev?: number;
};

function createPrismaClient() {
  void env.DATABASE_URL;

  return new PrismaClient({
    log: env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  }).$extends({
    query: {
      $allModels: {
        async $allOperations({ args, query }) {
          return query(rewriteSoftDeleteArgs(args));
        },
      },
    },
  });
}

function loanFacilityKnowsMoratorium(client: PrismaClientExtended): boolean {
  // Runtime DMMF — stale cached @prisma/client modules omit new fields.
  const models = (
    client as unknown as {
      _runtimeDataModel?: {
        models?: Record<string, { fields?: Array<{ name: string }> }>;
      };
    }
  )._runtimeDataModel?.models;
  const fields = models?.LoanFacility?.fields ?? [];
  return fields.some((field) => field.name === "moratoriumEnabled");
}

function isUsable(client: PrismaClientExtended | undefined): client is PrismaClientExtended {
  return (
    !!client &&
    typeof (
      client as { projectAccessRequest?: { findMany?: unknown } }
    ).projectAccessRequest?.findMany === "function" &&
    typeof (
      client as { loanFacility?: { findFirst?: unknown } }
    ).loanFacility?.findFirst === "function" &&
    typeof (
      client as { loanTransaction?: { findMany?: unknown } }
    ).loanTransaction?.findMany === "function" &&
    typeof (
      client as { bankRepayment?: { findMany?: unknown } }
    ).bankRepayment?.findMany === "function" &&
    typeof (
      client as { loanInterestRateHistory?: { findMany?: unknown } }
    ).loanInterestRateHistory?.findMany === "function" &&
    loanFacilityKnowsMoratorium(client)
  );
}

function getClient(): PrismaClientExtended {
  if (
    globalForPrisma.__kiPrismaRev === PRISMA_CLIENT_REV &&
    isUsable(globalForPrisma.__kiPrisma)
  ) {
    return globalForPrisma.__kiPrisma;
  }

  const previous = globalForPrisma.__kiPrisma;
  if (previous) {
    void (previous as { $disconnect?: () => Promise<void> })
      .$disconnect?.()
      .catch(() => undefined);
  }

  // Drop any legacy cache keys from older prisma.ts revisions
  const g = globalThis as Record<string, unknown>;
  delete g.prisma;
  delete g.prismaClientRev;

  const client = createPrismaClient();
  if (!isUsable(client)) {
    throw new Error(
      "Prisma Client is stale (missing LoanInterestRateHistory). Run `pnpm exec prisma generate`, stop `pnpm dev`, then start it again.",
    );
  }

  globalForPrisma.__kiPrisma = client;
  globalForPrisma.__kiPrismaRev = PRISMA_CLIENT_REV;
  return client;
}

export const prisma = getClient();
