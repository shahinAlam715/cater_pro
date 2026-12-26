import type { Dict } from "../types";

/** Shared labels — Bangla mirror of `en/common.ts` (same keys, always). */
export const bnCommon: Dict = {
  // বুকিং লাইফসাইকেল
  "status.pending": "অপেক্ষমাণ",
  "status.confirmed": "নিশ্চিত",
  "status.in-progress": "চলমান",
  "status.completed": "সম্পন্ন",
  "status.rejected": "প্রত্যাখ্যাত",
  "status.cancelled": "বাতিল",
  // পেমেন্ট অবস্থা
  "status.paid": "পরিশোধিত",
  "status.failed": "ব্যর্থ",
  "status.refunded": "ফেরতকৃত",
  "status.awaiting": "অর্থ প্রতীক্ষায়",
  "status.unpaid": "অপরিশোধিত",
  // ভূমিকা
  "role.admin": "অ্যাডমিন",
  "role.manager": "ক্যাটারিং ম্যানেজার",
  "role.customer": "গ্রাহক",
};
