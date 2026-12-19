"use client";

import { registerSchema } from "@caterpro/shared";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { useAuth } from "@/components/auth/auth-provider";
import { GoogleSignInButton } from "@/components/auth/google-sign-in-button";
import { FormField } from "@/components/form/form-field";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { zodFieldErrors } from "@/lib/validation";

export default function RegisterPage() {
  return (
    <Suspense fallback={null}>
      <RegisterForm />
    </Suspense>
  );
}

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { signUp } = useAuth();

  const nextPath = searchParams.get("next") || "/dashboard";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const confirmError = !confirmPassword
      ? "Please confirm your password."
      : confirmPassword !== password
        ? "Passwords do not match."
        : undefined;

    const parsed = registerSchema.safeParse({ name, email, password });

    // Confirmation is UI-only; the server enforces the same core rules.
    if (!parsed.success || confirmError) {
      setFieldErrors({
        ...(parsed.success ? {} : zodFieldErrors(parsed.error)),
        ...(confirmError ? { confirmPassword: confirmError } : {}),
      });
      return;
    }

    setFieldErrors({});
    setPending(true);
    try {
      await signUp(parsed.data);
      toast.success("Account created — welcome to CaterPro!");
      router.replace(nextPath);
      router.refresh();
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : "Registration failed. Please try again.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-2xl font-bold">Create your account</CardTitle>
        <CardDescription>
          New accounts start with the Customer role. Managers and admins are promoted by an
          administrator.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {formError ? (
            <Alert variant="destructive">
              <AlertTitle>Registration failed</AlertTitle>
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          ) : null}

          <FormField
            label="Full name"
            value={name}
            onChange={setName}
            error={fieldErrors.name}
            placeholder="Aisha Rahman"
            autoComplete="name"
            disabled={pending}
          />

          <FormField
            label="Email"
            type="email"
            value={email}
            onChange={setEmail}
            error={fieldErrors.email}
            placeholder="you@example.com"
            autoComplete="email"
            disabled={pending}
          />

          <FormField
            label="Password"
            type="password"
            value={password}
            onChange={setPassword}
            error={fieldErrors.password}
            placeholder="At least 8 characters"
            autoComplete="new-password"
            disabled={pending}
          />

          <FormField
            label="Confirm password"
            type="password"
            value={confirmPassword}
            onChange={setConfirmPassword}
            error={fieldErrors.confirmPassword}
            autoComplete="new-password"
            disabled={pending}
          />

          <Button
            type="submit"
            className="h-10 w-full bg-[#509101] text-white hover:bg-[#457f01]"
            disabled={pending}
          >
            {pending ? <Spinner /> : null}
            {pending ? "Creating account…" : "Create account"}
          </Button>
        </form>

        <div className="mt-3">
          <GoogleSignInButton disabled={pending} />
        </div>

        <p className="mt-5 text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-semibold text-[#509101] underline-offset-4 hover:underline"
          >
            Sign in
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
