"use client";

import type { AnchorHTMLAttributes, MouseEvent, ReactNode } from "react";
import {
  trackContactClick,
  type ContactMethod,
} from "@/lib/analytics/track";
import { cn } from "@/lib/utils";

type TrackedExternalLinkProps = Omit<
  AnchorHTMLAttributes<HTMLAnchorElement>,
  "onClick"
> & {
  contactMethod: ContactMethod;
  children: ReactNode;
  className?: string;
  onClick?: (event: MouseEvent<HTMLAnchorElement>) => void;
};

/** External tel / mailto / WhatsApp link with consent-gated GA4 contact_click. */
export function TrackedExternalLink({
  contactMethod,
  children,
  className,
  onClick,
  ...props
}: TrackedExternalLinkProps) {
  return (
    <a
      {...props}
      className={cn(className)}
      onClick={(event) => {
        trackContactClick(contactMethod);
        onClick?.(event);
      }}
    >
      {children}
    </a>
  );
}
