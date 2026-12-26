import Link from "next/link";
import { ChefHat } from "lucide-react";
import type { ReactNode } from "react";

import { LanguageToggle } from "@/components/language/language-toggle";
import { ThemeToggle } from "@/components/theme/theme-toggle";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="relative flex h-14 items-center border-b px-4">
        <Link href="/" className="mx-auto flex items-center gap-2 font-semibold tracking-tight">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <ChefHat className="size-4" aria-hidden="true" />
          </span>
          CaterPro
        </Link>
        <div className="absolute right-3 flex items-center gap-1">
          <ThemeToggle />
          <LanguageToggle />
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}
