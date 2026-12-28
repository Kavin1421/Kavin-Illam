import Image from "next/image";
import Link from "next/link";

import { AuthChrome } from "@/components/layout/auth-chrome";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { getOptionalUser } from "@/server/auth/session";

export default async function HomePage() {
  const user = await getOptionalUser();

  return (
    <AuthChrome>
      <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
        <section className="house-panel grid md:grid-cols-2">
          <div className="flex flex-col justify-center gap-7 p-6 sm:p-10 lg:p-12">
            <h1 className="house-title">Kavin Illam</h1>
            <p className="max-w-md text-lg leading-relaxed text-white/90">
              Keep track of your home construction, from the first payment to
              the final milestone. Your expenses, documents, and project team
              are all in one private place.
            </p>
            <div className="flex flex-wrap gap-3">
              {user ? (
                <Link
                  href="/projects"
                  className={cn(
                    buttonVariants({ size: "lg" }),
                    "bg-turmeric text-ink hover:bg-[#f7d97e]",
                  )}
                >
                  Open projects
                </Link>
              ) : (
                <>
                  <Link
                    href="/register"
                    className={cn(
                      buttonVariants({ size: "lg" }),
                      "bg-turmeric text-ink hover:bg-[#f7d97e]",
                    )}
                  >
                    Create account
                  </Link>
                  <Link
                    href="/login"
                    className={cn(
                      buttonVariants({ variant: "outline", size: "lg" }),
                      "border-white/50 bg-transparent text-white hover:border-white hover:bg-white/10",
                    )}
                  >
                    Sign in
                  </Link>
                </>
              )}
            </div>
          </div>
          <div className="px-6 pb-6 sm:px-10 sm:pb-10 md:py-6 md:pr-6 md:pl-0">
            <div className="house-doorway h-64 sm:h-80 md:h-full md:min-h-[28rem]">
              <Image
                src="/brand/home-hero.jpg"
                alt="Architectural render of a modern home"
                fill
                sizes="(min-width: 1152px) 540px, (min-width: 768px) 50vw, 100vw"
                loading="eager"
                fetchPriority="high"
                className="object-cover object-[65%_15%]"
              />
            </div>
          </div>
        </section>

        <section className="grid gap-8 py-10 sm:grid-cols-3 sm:py-12">
          <div>
            <h2 className="text-section">Separate projects</h2>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
              Each project has its own finances, documents, members, and
              settings. Switch between projects from the sidebar.
            </p>
          </div>
          <div>
            <h2 className="text-section">Your building team</h2>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
              Invite engineers and other collaborators to a project and choose
              what each person can access.
            </p>
          </div>
          <div>
            <h2 className="text-section">Private records</h2>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
              Private records stay out of shared totals, exports, and
              collaborator views.
            </p>
          </div>
        </section>
      </div>
    </AuthChrome>
  );
}
