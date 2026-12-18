import Link from "next/link";

import { cn } from "@/lib/utils";

interface LogoProps {
  className?: string;
  href?: string;
}

/** CaterPro wordmark: "Cater" in ink, "Pro" in brand green. */
export function Logo({ className, href = "/" }: LogoProps) {
  return (
    <Link
      href={href}
      className={cn(
        "font-heading text-[26px] font-bold leading-none text-[#0a0a0a]",
        className,
      )}
    >
      Cater<span className="text-[#509101]">Pro</span>
    </Link>
  );
}
