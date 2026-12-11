"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Command Center" },
  { href: "/opportunities", label: "Opportunity Queue" },
  { href: "/earnings", label: "Earnings Ledger" },
  { href: "/payouts", label: "Payout Bay" },
  { href: "/platforms", label: "Platforms" },
  { href: "/stats", label: "Telemetry" },
  { href: "/capture", label: "Field Kit" },
  { href: "/settings", label: "Settings" },
];

export default function Nav() {
  const path = usePathname();
  return (
    <nav className="nav" aria-label="Primary">
      <span className="nav-label">Operations</span>
      {LINKS.slice(0, 4).map((l) => (
        <Link key={l.href} href={l.href} className={path === l.href ? "active" : ""}>
          <i className="dot" />
          {l.label}
        </Link>
      ))}
      <span className="nav-label">Network</span>
      {LINKS.slice(4).map((l) => (
        <Link key={l.href} href={l.href} className={path === l.href ? "active" : ""}>
          <i className="dot" />
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
