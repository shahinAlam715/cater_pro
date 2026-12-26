import type { Dict } from "./types";
import { bnAdm } from "./bn/adm";
import { bnCommon } from "./bn/common";
import { bnDash } from "./bn/dash";
import { bnEngage } from "./bn/engage";
import { bnMgr } from "./bn/mgr";
import { bnShop } from "./bn/shop";
import { bnSite } from "./bn/site";
import { enAdm } from "./en/adm";
import { enCommon } from "./en/common";
import { enDash } from "./en/dash";
import { enEngage } from "./en/engage";
import { enMgr } from "./en/mgr";
import { enShop } from "./en/shop";
import { enSite } from "./en/site";
import type { Lang } from "./lang";

/**
 * All dictionaries, keyed by language. Namespaces are merged here — each
 * feature area owns exactly one file pair (`en/<ns>.ts` + `bn/<ns>.ts`) so
 * translations never collide. Key prefixes per namespace:
 *
 *   common  status.* / role.*   (statuses + roles, shared everywhere)
 *   site    nav.* foot.* home.* (navbar, footer, landing sections)
 *   shop    pkg.* book.* pay.*  (packages, booking flow, payment pages)
 *   engage  auth.* chat.*       (login/register, assistant chat)
 *   dash    dash.*              (dashboard shell, customer view, profile)
 *   mgr     mgr.*               (manager dashboard, package manager)
 *   adm     adm.*               (admin dashboard)
 *
 * Lookup order in `t()`: current language → English → the key itself, so a
 * missing translation degrades to English (then to the raw key) instead of
 * blank text.
 */
export const dictionaries: Record<Lang, Dict> = {
  en: {
    ...enCommon,
    ...enSite,
    ...enShop,
    ...enEngage,
    ...enDash,
    ...enMgr,
    ...enAdm,
  },
  bn: {
    ...bnCommon,
    ...bnSite,
    ...bnShop,
    ...bnEngage,
    ...bnDash,
    ...bnMgr,
    ...bnAdm,
  },
};
