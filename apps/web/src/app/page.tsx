import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { FeatureGrid } from "@/components/home/feature-grid";
import { Hero } from "@/components/home/hero";
import { Navbar } from "@/components/layout/navbar";
import { Button } from "@/components/ui/button";

export default function HomePage() {
  return (
    <>
      <Navbar />

      <main className="flex-1">
        <Hero />
        <FeatureGrid />

        <section className="border-t bg-muted/30">
          <div className="mx-auto max-w-6xl px-4 py-16 text-center">
            <h2 className="text-2xl font-semibold tracking-tight">Ready to get started?</h2>
            <p className="mx-auto mt-2 max-w-xl text-muted-foreground">
              Create a customer account in seconds, or sign in to reach your role workspace.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button asChild>
                <Link href="/register">
                  Create an account
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href="/login">Sign in</Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t py-6">
        <p className="mx-auto max-w-6xl px-4 text-center text-sm text-muted-foreground">
          © {new Date().getFullYear()} CaterPro — Catering Service Management Platform.
        </p>
      </footer>
    </>
  );
}
