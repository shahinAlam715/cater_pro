"use client";

import type { TokenResponse, UserProfile } from "@caterpro/shared";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { api, setAccessToken } from "@/lib/api";
import { authClient } from "@/lib/auth-client";

/**
 * Session state for the whole app.
 *
 * Bootstraps from the Better Auth session cookie by minting a JWT via
 * POST /api/token and loading the profile from GET /api/users/me — both of
 * which are validated server-side.
 */

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

export interface SignUpInput {
  name: string;
  email: string;
  password: string;
}

export interface SignInInput {
  email: string;
  password: string;
}

interface AuthContextValue {
  status: AuthStatus;
  user: UserProfile | null;
  signIn: (input: SignInInput) => Promise<UserProfile>;
  signUp: (input: SignUpInput) => Promise<UserProfile>;
  signOut: () => Promise<void>;
  refresh: () => Promise<UserProfile | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Turns Better Auth error codes into meaningful, user-facing messages. */
function humanizeAuthError(error: { code?: string; message?: string }): string {
  switch (error.code) {
    case "USER_ALREADY_EXISTS":
      return "An account with this email already exists. Try signing in instead.";
    case "INVALID_EMAIL_OR_PASSWORD":
    case "INVALID_EMAIL":
      return "Invalid email or password.";
    case "WEAK_PASSWORD":
      return "Please choose a password with at least 8 characters.";
    case "TOO_MANY_ATTEMPTS_TRY_LATER":
      return "Too many attempts. Please wait a moment and try again.";
    case "EMAIL_NOT_VERIFIED":
      return "Please verify your email address before signing in.";
    default:
      return error.message || "Authentication failed. Please try again.";
  }
}

async function loadSession(): Promise<UserProfile | null> {
  try {
    // Exchanges the session cookie (if any) for a fresh access token.
    const token = await api.post<TokenResponse>("/api/token");
    setAccessToken(token.token);
    return await api.get<UserProfile>("/api/users/me");
  } catch {
    setAccessToken(null);
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<UserProfile | null>(null);

  const applySession = useCallback((next: UserProfile | null) => {
    setUser(next);
    setStatus(next ? "authenticated" : "unauthenticated");
    return next;
  }, []);

  const refresh = useCallback(async () => {
    return applySession(await loadSession());
  }, [applySession]);

  useEffect(() => {
    // setState only inside the promise callback (React lint: no sync setState
    // in the effect body).
    let cancelled = false;
    void loadSession().then((session) => {
      if (!cancelled) applySession(session);
    });
    return () => {
      cancelled = true;
    };
  }, [applySession]);

  const signIn = useCallback(
    async (input: SignInInput): Promise<UserProfile> => {
      const { error } = await authClient.signIn.email(input);
      if (error) throw new Error(humanizeAuthError(error));

      const session = await loadSession();
      if (!session) {
        throw new Error("Signed in, but the session could not be loaded. Please try again.");
      }
      applySession(session);
      return session;
    },
    [applySession],
  );

  const signUp = useCallback(
    async (input: SignUpInput): Promise<UserProfile> => {
      const { error } = await authClient.signUp.email(input);
      if (error) throw new Error(humanizeAuthError(error));

      const session = await loadSession();
      if (!session) {
        throw new Error("Your account was created, but sign-in failed. Please sign in manually.");
      }
      applySession(session);
      return session;
    },
    [applySession],
  );

  const signOut = useCallback(async () => {
    try {
      await authClient.signOut();
    } catch {
      // Network failures must not leave the UI stuck in a signed-in state.
    }
    setAccessToken(null);
    applySession(null);
  }, [applySession]);

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, signIn, signUp, signOut, refresh }),
    [status, user, signIn, signUp, signOut, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside <AuthProvider>.");
  }
  return context;
}
