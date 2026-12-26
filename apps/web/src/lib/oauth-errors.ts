/**
 * Better Auth OAuth error codes → copy a person can act on.
 *
 * The same mapper is used at both ends of the Google round-trip:
 *  - immediately, when `POST /api/auth/sign-in/social` fails in the browser
 *    (the button toasts `error.code` from the API — Better Auth's API codes
 *    arrive upper-case, hence the `toLowerCase()`);
 *  - after redirect, when Better Auth lands on `errorCallbackURL` with
 *    `?error=<code>` (the login/register pages seed their alert from it).
 *
 * Codes come from Better Auth's `OAUTH_CALLBACK_ERROR_CODES` plus the OAuth
 * provider's own error (e.g. Google's `access_denied`) and a couple of
 * origin-check failures, so unknown codes fall through to a generic sentence
 * rather than rendering a raw machine string as the only message.
 */
const MESSAGES: Record<string, string> = {
  access_denied: "Google sign-in was cancelled. Please try again.",
  oauth_provider_not_found:
    "Google sign-in isn't configured on the server yet. Set GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET and try again.",
  provider_not_found:
    "Google sign-in isn't configured on the server yet. Set GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET and try again.",
  invalid_callback_url:
    "Google sign-in was blocked: the return address isn't trusted by the server.",
  invalid_error_callback_url:
    "Google sign-in was blocked: the return address isn't trusted by the server.",
  invalid_origin: "Google sign-in was blocked: this page's origin isn't trusted by the server.",
  missing_or_null_origin: "Google sign-in was blocked by the browser. Please try again.",
  state_not_found: "Your sign-in session expired. Please try again.",
  state_mismatch: "Your sign-in session expired. Please try again.",
  no_code: "Google didn't return a sign-in code. Please try again.",
  invalid_code: "Google didn't return a valid sign-in code. Please try again.",
  unable_to_get_user_info: "Google didn't share your profile. Please try again.",
  email_not_found:
    "Your Google account has no email address, so CaterPro can't set up an account.",
  email_not_verified: "Google couldn't verify this email address.",
  email_does_not_match: "That Google account's email doesn't match this account.",
  account_not_linked:
    "This email already has a CaterPro account that Google can't sign in to. Use your password instead.",
  unable_to_link_account:
    "This Google account couldn't be linked to your CaterPro account. Sign in with your password instead.",
  account_already_linked_to_different_user:
    "This Google account is already linked to a different CaterPro account.",
  internal_server_error: "Something went wrong completing Google sign-in. Please try again.",
};

/** Human-readable message for a Better Auth OAuth / API error code. */
export function describeOAuthError(code: string | null | undefined): string {
  if (!code) {
    return "Google sign-in failed. Please try again.";
  }
  const key = code.toLowerCase();
  return MESSAGES[key] ?? `Google sign-in failed (${code}). Please try again.`;
}
