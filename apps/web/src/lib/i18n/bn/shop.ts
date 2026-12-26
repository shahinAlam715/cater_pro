import type { Dict } from "../types";

/** Package browsing, booking flow and payment-result strings (Bangla). */
export const bnShop: Dict = {
  /* ---------------------------------------------------------------- */
  /* প্যাকেজ ব্রাউজিং (/packages গ্রিড, ডিটেইল পেজ, কার্ড)              */
  /* ---------------------------------------------------------------- */
  "shop.pkg.all.title": "সব ক্যাটারিং প্যাকেজ",
  "shop.pkg.search": "প্যাকেজের নাম দিয়ে খুঁজুন",

  // ফিল্টার বার
  "shop.pkg.filter.category": "ক্যাটারিং ক্যাটাগরি অনুযায়ী ফিল্টার",
  "shop.pkg.filter.all-categories": "সব ক্যাটাগরি",
  "shop.pkg.filter.price": "মূল্যের পরিসীমা অনুযায়ী ফিল্টার",
  "shop.pkg.filter.sort": "মূল্য অনুযায়ী সাজান",
  "shop.pkg.filter.clear": "ফিল্টার মুছুন",
  "shop.pkg.sort.asc": "মূল্য: কম থেকে বেশি",
  "shop.pkg.sort.desc": "মূল্য: বেশি থেকে কম",
  "shop.pkg.range.all": "মূল্য পরিসীমা",
  "shop.pkg.range.under-500": "৳500-এর কম",
  "shop.pkg.range.500-999": "৳500 – ৳999",
  "shop.pkg.range.1000-1999": "৳1000 – ৳1999",
  "shop.pkg.range.2000-plus": "৳2000+",

  // ফলাফল সংখ্যা / লোডিং / ত্রুটি / খালি অবস্থা
  "shop.pkg.count.one": "প্যাকেজ উপলব্ধ",
  "shop.pkg.count.other": "প্যাকেজ উপলব্ধ",
  "shop.pkg.loading": "প্যাকেজ লোড হচ্ছে…",
  "shop.pkg.error.list-title": "প্যাকেজ লোড করা যায়নি",
  "shop.pkg.error.load-title": "প্যাকেজটি লোড করা যায়নি",
  "shop.pkg.error.desc":
    "সার্ভার থেকে কোনো সাড়া পাওয়া যায়নি। API চলছে কি না দেখে আবার চেষ্টা করুন।",
  "shop.pkg.retry": "আবার চেষ্টা করুন",
  "shop.pkg.empty.pristine-title": "এখনো কোনো প্যাকেজ নেই",
  "shop.pkg.empty.pristine-desc":
    "ক্যাটারিং ম্যানেজাররা প্যাকেজ প্রকাশ করলেই এখানে দেখা যাবে।",
  "shop.pkg.empty.filtered-title": "আপনার ফিল্টারে কোনো প্যাকেজ মেলেনি",
  "shop.pkg.empty.filtered-desc": "অন্য সার্চ, মূল্য পরিসীমা বা ক্যাটাগরি দিয়ে চেষ্টা করুন।",

  // পৃষ্ঠাবিন্যাস
  "shop.pkg.pagination.label": "পৃষ্ঠা নেভিগেশন",
  "shop.pkg.pagination.prev": "আগের পৃষ্ঠা",
  "shop.pkg.pagination.next": "পরের পৃষ্ঠা",

  // ডিটেইল পেজ
  "shop.pkg.notfound.title": "প্যাকেজ পাওয়া যায়নি",
  "shop.pkg.notfound.desc": "এই ক্যাটারিং প্যাকেজটি নেই অথবা আর উপলব্ধ নয়।",
  "shop.pkg.notfound.browse": "সব প্যাকেজ দেখুন",
  "shop.pkg.partner": "ক্যাটারিং পার্টনার",
  "shop.pkg.per-person": "প্রতি ব্যক্তি",
  "shop.pkg.person": "ব্যক্তি",
  "shop.pkg.min": "সর্বনিম্ন",
  "shop.pkg.guests": "জন অতিথি",
  "shop.pkg.book-cta": "এই প্যাকেজটি বুক করুন",
  "shop.pkg.menu.title": "অন্তর্ভুক্ত মেনু",
  "shop.pkg.menu.empty": "এই প্যাকেজে এখনো কোনো মেনু তালিকাভুক্ত নেই।",
  "shop.pkg.additional": "অতিরিক্ত তথ্য",

  // কার্ড
  "shop.pkg.view-details": "বিস্তারিত দেখুন",

  /* ---------------------------------------------------------------- */
  /* বুকিং ফ্লো (ফর্ম, ডিটেইলস পেজ, স্ট্যাটাস সারফেস)                  */
  /* ---------------------------------------------------------------- */
  "shop.book.title": "বুকিং",
  "shop.book.booking-id": "বুকিং আইডি:",
  "shop.book.dashboard": "ড্যাশবোর্ড",
  "shop.book.all-packages": "সব প্যাকেজ",
  "shop.book.back-to-package": "প্যাকেজে ফিরে যান",
  "shop.book.notfound.title": "বুকিং পাওয়া যায়নি",
  "shop.book.notfound.desc": "এই বুকিংটি নেই, অথবা এটি অন্য অ্যাকাউন্টের।",
  "shop.book.notfound.browse": "প্যাকেজ দেখুন",
  "shop.book.error.title": "বুকিং লোড করা যায়নি",

  // অগ্রগতি ট্র্যাকার
  "shop.book.track": "অগ্রগতি দেখুন",
  "shop.book.progress-aria": "বুকিংয়ের অগ্রগতি",
  "shop.book.current": "বর্তমান:",
  "shop.book.event-completed": "অনুষ্ঠান সম্পন্ন",
  "shop.book.cancelled-banner": "এই বুকিংটি বাতিল করা হয়েছে — কোনো অর্থ দিতে হবে না।",
  "shop.book.rejected-banner":
    "ক্যাটারিং ম্যানেজার এই বুকিংটি প্রত্যাখ্যান করেছেন — কোনো অর্থ দিতে হবে না।",

  // বুকিং ফর্ম
  "shop.book.heading": "বুকিং:",
  "shop.book.event-type": "অনুষ্ঠানের ধরন",
  "shop.book.event-type.placeholder": "বিবাহ",
  "shop.book.event-date": "অনুষ্ঠানের তারিখ",
  "shop.book.location": "অবস্থান",
  "shop.book.location.placeholder": "অনুষ্ঠানের ঠিকানা",
  "shop.book.guests-label": "অতিথির সংখ্যা",
  "shop.book.guests": "অতিথি",
  "shop.book.special": "বিশেষ নির্দেশনা",
  "shop.book.special.placeholder": "ঐচ্ছিক",
  "shop.book.min-guests": "সর্বনিম্ন",
  "shop.book.min-guests-req": "অন্তত",
  "shop.book.min-guests-end": " প্রয়োজন।",
  "shop.book.price-per-person": "প্রতি ব্যক্তির মূল্য",
  "shop.book.total": "মোট অঙ্ক",
  "shop.book.no-advance": "কোনো অগ্রিম পরিশোধ নেই। অনুষ্ঠান সম্পন্ন হওয়ার পর আপনি পরিশোধ করবেন।",
  "shop.book.submit": "বুকিং অনুরোধ পাঠান",
  "shop.book.submitting": "জমা হচ্ছে…",
  "shop.book.auth.title": "বুকিং করতে সাইন ইন করুন",
  "shop.book.auth.desc":
    "বুকিং অনুরোধ আপনার অ্যাকাউন্টের সাথে যুক্ত থাকে, ফলে আপনি এর অগ্রগতি অনুসরণ করতে পারবেন এবং অনুষ্ঠানের পর পরিশোধ করতে পারবেন।",
  "shop.book.auth.signin": "সাইন ইন",
  "shop.book.auth.register": "নতুন অ্যাকাউন্ট খুলুন",

  // বুকিং ডিটেইলস পেজ
  "shop.book.event-info": "অনুষ্ঠানের তথ্য",
  "shop.book.special-notes": "বিশেষ নোট",
  "shop.book.none": "নেই",
  "shop.book.package": "ক্যাটারিং প্যাকেজ",
  "shop.book.managed-by": "পরিচালনায়",
  "shop.book.view-package": "প্যাকেজ দেখুন",
  "shop.book.package-gone": "এই বুকিংয়ের প্যাকেজটি আর উপলব্ধ নয়।",
  "shop.book.menu-empty": "এই প্যাকেজে কোনো মেনু তালিকাভুক্ত নেই।",
  "shop.book.payment": "পেমেন্ট",
  "shop.book.payment-status": "পেমেন্টের অবস্থা",
  "shop.book.transaction-id": "লেনদেন আইডি",
  "shop.book.amount": "পরিমাণ",
  "shop.book.paid-at": "পরিশোধের সময়",
  "shop.book.pay": "পরিশোধ করুন:",
  "shop.book.paying": "পেমেন্ট করা হচ্ছে…",
  "shop.book.fully-paid": "সম্পূর্ণ পরিশোধিত — ধন্যবাদ!",
  "shop.book.pay-unlocks":
    "ক্যাটারিং ম্যানেজার অনুষ্ঠানটি সম্পন্ন হিসেবে চিহ্নিত করলে পেমেন্টের সুযোগ খুলবে।",

  // বাতিল প্রবাহ
  "shop.book.cancel.title": "পরিকল্পনা বদলেছেন?",
  "shop.book.cancel.desc": "অনুরোধটি এখনো অপেক্ষমাণ থাকা অবস্থায় আপনি এটি বাতিল করতে পারবেন।",
  "shop.book.cancel.button": "বুকিং অনুরোধ বাতিল করুন",
  "shop.book.cancel.confirm": "এই বুকিং অনুরোধটি বাতিল করবেন?",
  "shop.book.cancel.irreversible": "এটি আর ফিরিয়ে আনা যাবে না।",
  "shop.book.cancel.yes": "হ্যাঁ, বাতিল করুন",
  "shop.book.cancel.cancelling": "বাতিল করা হচ্ছে…",
  "shop.book.cancel.keep": "বুকিং রাখুন",

  // বুকিং সারসংক্ষেপ কার্ড
  "shop.book.summary": "বুকিং সারসংক্ষেপ",
  "shop.book.status": "অবস্থা",
  "shop.book.requested": "অনুরোধের সময়",
  "shop.book.updated": "সর্বশেষ আপডেট",

  // টোস্ট
  "shop.book.toast.submitted": "বুকিং অনুরোধ জমা হয়েছে!",
  "shop.book.toast.submitted-desc": "ক্যাটারিং ম্যানেজার শীঘ্রই এটি পর্যালোচনা করবেন।",
  "shop.book.toast.submit-error": "বুকিং জমা দেওয়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।",
  "shop.book.cancel-toast": "বুকিং অনুরোধ বাতিল করা হয়েছে।",
  "shop.book.cancel-error": "বুকিং বাতিল করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।",
  "shop.book.already-paid": "এই বুকিংয়ের অর্থ ইতিমধ্যে পরিশোধ হয়ে গেছে।",
  "shop.book.pay-error": "পেমেন্ট শুরু করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।",
  "shop.book.pay-verified-toast": "পেমেন্ট যাচাই সম্পন্ন হয়েছে — ধন্যবাদ!",
  "shop.book.pay-cancelled-toast":
    "পেমেন্ট বাতিল হয়েছে — অনুষ্ঠান সম্পন্ন হওয়ার পর যেকোনো সময় পরিশোধ করতে পারবেন।",
  "shop.book.pay-verify-error":
    "পেমেন্ট যাচাই করা যায়নি। অনুগ্রহ করে সাপোর্টে যোগাযোগ করুন।",

  /* ---------------------------------------------------------------- */
  /* পেমেন্ট ফলাফল পেজ (/payment/success, /payment/failure)            */
  /* ---------------------------------------------------------------- */
  "shop.pay.verifying": "স্ট্রাইপে আপনার পেমেন্ট নিশ্চিত করা হচ্ছে…",
  "shop.pay.success.title": "পেমেন্ট সফল হয়েছে!",
  "shop.pay.received": "প্রাপ্ত — আপনার বুকিং সম্পূর্ণ পরিশোধিত।",
  "shop.pay.transaction": "লেনদেন",
  "shop.pay.view-bookings": "আমার বুকিং দেখুন",
  "shop.pay.view-details": "বুকিংয়ের বিস্তারিত দেখুন",
  "shop.pay.error.title": "পেমেন্ট নিশ্চিত হয়নি",
  "shop.pay.error.incomplete": "এই পেমেন্ট নিশ্চিতকরণ লিংকটি অসম্পূর্ণ।",
  "shop.pay.error.generic": "পেমেন্ট নিশ্চিত করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।",
  "shop.pay.retry": "আবার চেষ্টা করুন",
  "shop.pay.failure.title": "পেমেন্ট সম্পন্ন হয়নি",
  "shop.pay.failure.desc":
    "আপনার পেমেন্ট বাতিল হয়েছে বা সম্পন্ন হয়নি, তাই কোনো টাকা কাটা হয়নি। ক্যাটারিং ম্যানেজার অনুষ্ঠানটি সম্পন্ন হিসেবে চিহ্নিত করলে আপনি যেকোনো সময় পরিশোধ করতে পারবেন।",
  "shop.pay.browse": "প্যাকেজ দেখুন",
};
