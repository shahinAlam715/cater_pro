"use client";

import Link from "next/link";
import { toast } from "sonner";

import { Logo } from "@/components/brand/logo";

const QUICK_LINKS = [
  { label: "Services", href: "/#packages" },
  { label: "About Us", href: "/#why-choose" },
  { label: "Contact", href: "/#contact" },
] as const;

const columnHeadingClass =
  "font-heading text-[16px] font-semibold leading-[1.25] text-white";
const linkClass =
  "font-heading text-[16px] font-medium leading-[1.25] text-[#cfcfcf] transition-colors hover:text-white";

export function Footer() {
  return (
    <footer id="contact" className="mt-[22px] bg-[#050505] pb-10 pt-10">
      <div className="mx-auto grid w-full max-w-[1280px] grid-cols-2 gap-8 px-5 sm:px-8 lg:grid-cols-4 lg:gap-5 lg:px-12">
        <div className="col-span-2 lg:col-span-1">
          <Logo className="text-white" />
          <p className="mt-4 max-w-[270px] font-heading text-[16px] leading-[1.25] text-[#a3a3a3]">
            Book trusted caterers and pay after your event.
          </p>
          <p className="mt-8 font-heading text-[16px] leading-[1.25] text-[#8a8a8a]">
            © 2026 CaterPro
          </p>
        </div>

        <div>
          <h3 className={columnHeadingClass}>Quick links</h3>
          <ul className="mt-3 flex flex-col">
            {QUICK_LINKS.map((link) => (
              <li key={link.label}>
                <Link href={link.href} className={linkClass}>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className={columnHeadingClass}>Contact</h3>
          <ul className="mt-3 flex flex-col">
            <li>
              <a href="mailto:hello@caterpro.com" className={linkClass}>
                hello@caterpro.com
              </a>
            </li>
            <li>
              <a href="tel:+8801700000000" className={linkClass}>
                +880 1700 000000
              </a>
            </li>
          </ul>
        </div>

        <div>
          <h3 className={columnHeadingClass}>Newsletter</h3>
          <button
            type="button"
            onClick={() => toast.info("Newsletter subscription will be available soon.")}
            className="mt-3 rounded-lg bg-[#509101] px-[18px] py-2.5 font-heading text-[14px] font-semibold leading-[1.4] text-white transition-colors hover:bg-[#457f01]"
          >
            Subscribe
          </button>
        </div>
      </div>
    </footer>
  );
}
