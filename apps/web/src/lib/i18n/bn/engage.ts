import type { Dict } from "../types";

/** Login/register and the CaterPro Assistant chat strings (Bangla). */
export const bnEngage: Dict = {
  // ── অথ (লগইন + রেজিস্টার) ──
  "auth.email": "ইমেইল",
  // উদাহরণ ঠিকানা — শুধু ফরম্যাট দেখানো, দুই ভাষায় অভিন্ন।
  "auth.emailPlaceholder": "you@example.com",
  "auth.password": "পাসওয়ার্ড",

  // ── লগইন ──
  "auth.login.title": "ফিরে আসায় স্বাগতম",
  "auth.login.alertTitle": "সাইন ইন ব্যর্থ হয়েছে",
  "auth.login.error": "সাইন ইন ব্যর্থ হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।",
  "auth.login.welcomeToast": "ফিরে আসায় স্বাগতম!",
  "auth.login.submit": "লগইন",
  "auth.login.submitPending": "সাইন ইন হচ্ছে…",
  "auth.login.noAccount": "অ্যাকাউন্ট নেই?",
  "auth.login.registerLink": "রেজিস্টার",

  // ── রেজিস্টার ──
  "auth.register.title": "আপনার অ্যাকাউন্ট তৈরি করুন",
  "auth.register.description":
    "নতুন অ্যাকাউন্ট গ্রাহক হিসেবে শুরু হয়। ক্যাটারিং ম্যানেজার ও অ্যাডমিন তৈরি করেন একজন প্রশাসক।",
  "auth.register.alertTitle": "রেজিস্ট্রেশন ব্যর্থ হয়েছে",
  "auth.register.error": "রেজিস্ট্রেশন ব্যর্থ হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।",
  "auth.register.toast": "অ্যাকাউন্ট তৈরি হয়েছে — CaterPro-তে স্বাগতম!",
  "auth.register.fullName": "পূর্ণ নাম",
  "auth.register.namePlaceholder": "আয়শা রহমান",
  "auth.register.passwordPlaceholder": "কমপক্ষে ৮ অক্ষর",
  "auth.register.confirmPassword": "পাসওয়ার্ড নিশ্চিত করুন",
  "auth.register.confirmMissing": "অনুগ্রহ করে আপনার পাসওয়ার্ড নিশ্চিত করুন।",
  "auth.register.confirmMismatch": "পাসওয়ার্ড দুটি মিলছে না।",
  "auth.register.submit": "অ্যাকাউন্ট তৈরি করুন",
  "auth.register.submitPending": "অ্যাকাউন্ট তৈরি হচ্ছে…",
  "auth.register.haveAccount": "ইতিমধ্যে অ্যাকাউন্ট আছে?",
  "auth.register.signInLink": "সাইন ইন",

  // ── অ্যাসিস্ট্যান্ট চ্যাট (প্যানেল + উইজেট + /assistant) ──
  "chat.brand": "CaterPro সহকারী",
  "chat.welcome":
    "কীভাবে সাহায্য করতে পারি? আমি ক্যাটারিং সহকারী — আপনার অনুষ্ঠান সম্পর্কে বলুন (ধরন, অতিথি সংখ্যা, বাজেট, খাদ্যের পছন্দ) এবং আমাদের লাইভ মেনু ও মূল্যের ভিত্তিতে উপযুক্ত প্যাকেজ সাজিয়ে দেব। বুকিং ও পেমেন্ট সম্পর্কেও যা খুশি জিজ্ঞাসা করতে পারেন।",
  "chat.suggest.birthday":
    "৮০ জন অতিথির জন্মদিন, বাজেট ৳৪০,০০০ — একটি প্যাকেজ সাজিয়ে দিন",
  "chat.suggest.price": "প্যাকেজের মূল্য কীভাবে নির্ধারিত হয়?",
  "chat.suggest.booking": "বুকিং ও পেমেন্ট কীভাবে কাজ করে?",
  "chat.suggest.menu": "বিয়ের অনুষ্ঠানের জন্য মেনুর সমন্বয় সাজিয়ে দিন",
  "chat.thinking": "ভাবছি…",
  "chat.thinkingAria": "সহকারী উত্তর তৈরি করছে",
  "chat.error":
    "এই মুহূর্তে সহকারীটি পাওয়া যাচ্ছে না। আপনার সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।",
  "chat.retry": "পুনরায় চেষ্টা করুন",
  "chat.placeholder":
    "আপনার অনুষ্ঠান, অতিথি ও বাজেট বর্ণনা করুন… (পাঠাতে Enter, নতুন লাইনে Shift+Enter)",
  "chat.composerAria": "CaterPro সহকারীকে বার্তা লিখুন",
  "chat.send": "পাঠান",
  "chat.sending": "পাঠানো হচ্ছে…",
  "chat.widgetDisclaimer":
    "CaterPro-এর লাইভ প্যাকেজ তথ্য থেকে — চূড়ান্ত মূল্য ক্যাটারিং ম্যানেজারের সাথে নিশ্চিত করুন।",
  "chat.headingSub": "প্যাকেজ সুপারিশ, মূল্য, মেনু, বুকিং ও পেমেন্ট — যা খুশি জিজ্ঞাসা করুন।",
  "chat.footerText":
    "উত্তর তৈরি হয়েছে CaterPro-এর লাইভ প্যাকেজ তথ্য থেকে — চূড়ান্ত মূল্য সবসময় ক্যাটারিং ম্যানেজারের সাথে নিশ্চিত করুন।",
  "chat.footerLink": "প্যাকেজ দেখুন",

  // ── ফ্লোটিং উইজেট ──
  "chat.widget.greeting": "কীভাবে সাহায্য করতে পারি?",
  "chat.widget.status": "অনলাইন · লাইভ প্যাকেজ তথ্য থেকে উত্তর দেয়",
  "chat.widget.dialogAria": "CaterPro সহকারীর চ্যাট",
  "chat.widget.closeAria": "চ্যাট বন্ধ করুন",
  "chat.widget.openAria": "CaterPro সহকারী খুলুন",
  "chat.widget.closeFullAria": "CaterPro সহকারী বন্ধ করুন",
};
