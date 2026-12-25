"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";

interface Props extends ComponentProps<typeof Link> {
  onNavigate?: () => void;
}

export function SmoothAnchorLink({ href, onClick, onNavigate, ...props }: Props) {
  const pathname = usePathname();
  const hrefStr = typeof href === "string" ? href : href.pathname ?? "";

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented) return;

    if (hrefStr === "/" && pathname === "/") {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: "smooth" });
      if (window.location.hash) {
        window.history.replaceState(null, "", "/");
      }
      onNavigate?.();
      return;
    }

    if (hrefStr.startsWith("/#") && pathname === "/") {
      const id = hrefStr.slice(2);
      const target = document.getElementById(id);
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        window.history.replaceState(null, "", hrefStr);
        onNavigate?.();
      }
    }
  };

  return <Link href={href} onClick={handleClick} {...props} />;
}
