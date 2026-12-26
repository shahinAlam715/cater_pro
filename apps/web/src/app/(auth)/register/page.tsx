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
import { useLanguage } from "@/lib/i18n/language-provider";
import { describeOAuthError } from "@/lib/oauth-errors";
import { zodFieldErrors } from "@/lib/validation";

export default function RegisterPage() {
  return (
    <Suspense fallback={null}>
      <RegisterForm />
    </Suspense>
  );
}

function RegisterForm() {
  const { t } = useLanguage();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { signUp } = useAuth();

  const nextPath = searchParams.get("next") || "/dashboard";
  // Better Auth redirects back here with `?error=<code>` when the Google
  // round-trip fails (cancelled consent, expired state, provider misconfigured).
  const oauthError = searchParams.get("error");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(
    oauthError ? describeOAuthError(oauthError) : null,
  );
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const confirmError = !confirmPassword
      ? t("auth.register.confirmMissing")
      : confirmPassword !== password
        ? t("auth.register.confirmMismatch")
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
      toast.success(t("auth.register.toast"));
      router.replace(nextPath);
      router.refresh();
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : t("auth.register.error"),
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-2xl font-bold">{t("auth.register.title")}</CardTitle>
        <CardDescription>{t("auth.register.description")}</CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {formError ? (
            <Alert variant="destructive">
              <AlertTitle>{t("auth.register.alertTitle")}</AlertTitle>
              <AlertDescription>{formError}</AlertDescription>
            </Alert>
          ) : null}

          <FormField
            label={t("auth.register.fullName")}
            value={name}
            onChange={setName}
            error={fieldErrors.name}
            placeholder={t("auth.register.namePlaceholder")}
            autoComplete="name"
            disabled={pending}
          />

          <FormField
            label={t("auth.email")}
            type="email"
            value={email}
            onChange={setEmail}
            error={fieldErrors.email}
            placeholder={t("auth.emailPlaceholder")}
            autoComplete="email"
            disabled={pending}
          />

          <FormField
            label={t("auth.password")}
            type="password"
            value={password}
            onChange={setPassword}
            error={fieldErrors.password}
            placeholder={t("auth.register.passwordPlaceholder")}
            autoComplete="new-password"
            disabled={pending}
          />

          <FormField
            label={t("auth.register.confirmPassword")}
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
            {pending ? t("auth.register.submitPending") : t("auth.register.submit")}
          </Button>
        </form>

        <div className="mt-3">
          <GoogleSignInButton callbackURL={nextPath} disabled={pending} />
        </div>

        <p className="mt-5 text-center text-sm text-muted-foreground">
          {t("auth.register.haveAccount")}{" "}
          <Link
            href="/login"
            className="font-semibold text-[#509101] underline-offset-4 hover:underline"
          >
            {t("auth.register.signInLink")}
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
