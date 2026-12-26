import type { Dict } from "../types";

/** Login/register and the CaterPro Assistant chat strings. */
export const enEngage: Dict = {
  // ── Auth (shared by login + register) ──
  "auth.email": "Email",
  // Example address — a format demo, identical in both languages.
  "auth.emailPlaceholder": "you@example.com",
  "auth.password": "Password",

  // ── Login ──
  "auth.login.title": "Welcome back",
  "auth.login.alertTitle": "Sign-in failed",
  "auth.login.error": "Sign-in failed. Please try again.",
  "auth.login.welcomeToast": "Welcome back!",
  "auth.login.submit": "Login",
  "auth.login.submitPending": "Signing in…",
  "auth.login.noAccount": "No account?",
  "auth.login.registerLink": "Register",

  // ── Register ──
  "auth.register.title": "Create your account",
  "auth.register.description":
    "New accounts start with the Customer role. Managers and admins are promoted by an administrator.",
  "auth.register.alertTitle": "Registration failed",
  "auth.register.error": "Registration failed. Please try again.",
  "auth.register.toast": "Account created — welcome to CaterPro!",
  "auth.register.fullName": "Full name",
  "auth.register.namePlaceholder": "Aisha Rahman",
  "auth.register.passwordPlaceholder": "At least 8 characters",
  "auth.register.confirmPassword": "Confirm password",
  "auth.register.confirmMissing": "Please confirm your password.",
  "auth.register.confirmMismatch": "Passwords do not match.",
  "auth.register.submit": "Create account",
  "auth.register.submitPending": "Creating account…",
  "auth.register.haveAccount": "Already have an account?",
  "auth.register.signInLink": "Sign in",

  // ── Assistant chat (panel + widget + /assistant) ──
  "chat.brand": "CaterPro Assistant",
  "chat.welcome":
    "How can I help you? I'm the Catering Assistant — tell me about your event (type, guest count, budget, food preferences) and I'll suggest suitable packages from our live menu and pricing. You can also ask anything about booking and payment.",
  "chat.suggest.birthday":
    "Birthday party for 80 guests, budget ৳40,000 — suggest a package",
  "chat.suggest.price": "How is the price of a package calculated?",
  "chat.suggest.booking": "How does booking and payment work?",
  "chat.suggest.menu": "Suggest a menu combination for a wedding",
  "chat.thinking": "Thinking…",
  "chat.thinkingAria": "Assistant is thinking",
  "chat.error": "The assistant is unavailable right now. Check your connection and try again.",
  "chat.retry": "Retry",
  "chat.placeholder":
    "Describe your event, guests, budget… (Enter to send, Shift+Enter for a new line)",
  "chat.composerAria": "Message the CaterPro Assistant",
  "chat.send": "Send",
  "chat.sending": "Sending…",
  "chat.widgetDisclaimer":
    "From CaterPro's live package data — confirm the final price with the Catering Manager.",
  "chat.headingSub": "Package suggestions, pricing, menus, booking & payment — ask anything.",
  "chat.footerText":
    "Answers are generated from CaterPro's live package data — always confirm the final price with the Catering Manager.",
  "chat.footerLink": "Browse packages",

  // ── Floating widget ──
  "chat.widget.greeting": "How can I help you?",
  "chat.widget.status": "Online · replies from live package data",
  "chat.widget.dialogAria": "CaterPro Assistant chat",
  "chat.widget.closeAria": "Close chat",
  "chat.widget.openAria": "Open CaterPro Assistant",
  "chat.widget.closeFullAria": "Close CaterPro Assistant",
};
