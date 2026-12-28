import Image from "next/image";
import type { ReactNode } from "react";

import { AuthChrome } from "@/components/layout/auth-chrome";

export default function AuthSectionLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <AuthChrome>
      <div className="mx-auto grid w-full max-w-6xl flex-1 gap-8 px-4 py-6 sm:px-6 sm:py-10 lg:grid-cols-2">
        <div className="house-panel hidden h-[min(38rem,calc(100svh-10rem))] min-h-[30rem] flex-col justify-between gap-6 self-center p-8 lg:flex">
          <p className="font-heading text-4xl leading-tight text-white">
            Your home, in progress.
          </p>
          <div className="house-doorway min-h-0 flex-1">
            <Image
              src="/brand/home-hero.jpg"
              alt=""
              fill
              sizes="(min-width: 1024px) 45vw, 0px"
              className="object-cover object-[65%_15%]"
            />
          </div>
        </div>
        <div className="flex min-w-0 items-center justify-center">
          <div className="auth-form w-full">{children}</div>
        </div>
      </div>
    </AuthChrome>
  );
}
