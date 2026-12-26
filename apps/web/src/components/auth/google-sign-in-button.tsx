"use client";

import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { describeOAuthError } from "@/lib/oauth-errors";
import { cn } from "@/lib/utils";

/** The official Google "G" mark (4 colors) — no icon library needed. */
function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      className={cn("size-4", className)}
    >
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

interface GoogleSignInButtonProps {
  /** Path to land on after a successful OAuth round-trip (`callbackURL`). */
  callbackURL?: string;
  disabled?: boolean;
  className?: string;
}

/**
 * "Continue with Google" — starts Better Auth's OAuth redirect flow.
 *
 * `authClient.signIn.social` POSTs `/api/auth/sign-in/social`, and the client's
 * built-in redirect plugin navigates the browser to Google's consent screen.
 * Google sends the user back to the API's `/api/auth/callback/google`, which
 * creates the account (first time) or signs the existing one in, sets the
 * session cookie and redirects to `callbackURL`.
 *
 * IMPORTANT: every URL handed to the server must be ABSOLUTE and point at this
 * app. The auth server lives on its own origin (`NEXT_PUBLIC_API_URL`), so a
 * relative `/dashboard` would resolve against the API after the round-trip and
 * land on a 404 instead of the dashboard.
 */
export function GoogleSignInButton({
  callbackURL = "/dashboard",
  disabled,
  className,
}: GoogleSignInButtonProps) {
  const [pending, setPending] = useState(false);

  async function handleGoogleSignIn() {
    if (pending) return;
    setPending(true);

    const here = window.location;
    const absolute = (path: string) => new URL(path, here.origin).toString();

    try {
      const { error } = await authClient.signIn.social({
        provider: "google",
        callbackURL: absolute(callbackURL),
        // Land back on the page that started it (with any existing query)
        // instead of the API's generic error page; the login/register pages
        // turn `?error=<code>` into a readable message.
        errorCallbackURL: absolute(here.pathname + here.search),
      });

      if (error) {
        // Only reached when the request itself failed (provider not
        // configured, untrusted callback URL, network…). On success the
        // redirect plugin already set window.location.href to Google.
        setPending(false);
        toast.error(describeOAuthError(error.code));
      }
    } catch {
      setPending(false);
      toast.error(describeOAuthError(undefined));
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      disabled={disabled || pending}
      onClick={handleGoogleSignIn}
      className={cn("h-10 w-full gap-2.5", className)}
    >
      <GoogleIcon />
      Continue with Google
    </Button>
  );
}
