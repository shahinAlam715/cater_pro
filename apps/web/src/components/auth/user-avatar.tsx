"use client";

import { UserRound } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

interface UserAvatarProps {
  /** Better Auth `image` — when missing (or fails to load) the default avatar shows. */
  image?: string;
  name: string;
  size?: "sm" | "default" | "lg";
}

/**
 * Round user avatar with the default avatar (person glyph) as fallback —
 * used in the dashboard header/sidebar and the profile card.
 */
export function UserAvatar({ image, name, size = "default" }: UserAvatarProps) {
  return (
    <Avatar size={size} className="border border-[#e5e7eb] bg-[#f3f4f6]">
      {image ? <AvatarImage src={image} alt={name} /> : null}
      <AvatarFallback className="bg-[#e6eddd] text-[#457f01]">
        <UserRound className={size === "lg" ? "size-5" : "size-4"} aria-hidden="true" />
      </AvatarFallback>
    </Avatar>
  );
}
