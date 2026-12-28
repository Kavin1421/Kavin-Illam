import Link from "next/link";
import { Home } from "lucide-react";
import type { ReactNode } from "react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { getOptionalUser } from "@/server/auth/session";

export async function AuthChrome({ children }: { children: ReactNode }) {
  const user = await getOptionalUser();

  return (
    <div className="flex min-h-svh flex-col">
      <header className="sticky top-0 z-30 border-b border-border bg-background pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5 rounded-md">
            <span className="flex size-9 items-center justify-center rounded-t-full rounded-b-sm bg-indigo text-turmeric">
              <Home className="size-4" aria-hidden />
            </span>
            <span className="font-heading text-xl text-foreground">
              Kavin Illam
            </span>
          </Link>
          <nav className="flex items-center gap-2 text-sm">
            {user ? (
              <Link
                href="/projects"
                className={cn(buttonVariants({ size: "sm" }))}
              >
                Open projects
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="px-2 text-foreground underline-offset-4 hover:underline"
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  className={cn(buttonVariants({ size: "sm" }))}
                >
                  Register
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>
      <main className="flex flex-1 flex-col">{children}</main>
      <footer className="mx-auto w-full max-w-6xl px-4 py-5 text-sm text-muted-foreground sm:px-6">
        Kavin Illam, a private portal for building your home.
      </footer>
    </div>
  );
}
