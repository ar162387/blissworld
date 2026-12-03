"use client";

import Link, { useLinkStatus } from "next/link";
import type { ComponentProps } from "react";

export function StoreLink({
  children,
  className,
  ...props
}: ComponentProps<typeof Link>) {
  return (
    <Link {...props} className={`store-link ${className ?? ""}`}>
      {children}
      <LinkStatus />
    </Link>
  );
}

function LinkStatus() {
  const { pending } = useLinkStatus();
  return (
    <span className="sr-only store-link-status" role="status">
      {pending ? "Opening…" : ""}
    </span>
  );
}
