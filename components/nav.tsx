"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShieldCheck } from "lucide-react";
export default function Nav() {
  const path = usePathname();
  return (
    <header>
      <nav>
        <Link href="/" className="brand">
          <svg width="34" height="32" viewBox="0 0 34 32" aria-hidden>
            <path
              fill="currentColor"
              d="M0 28 6 15h6L6 28zm10 0L19 8h6l-9 20zm10 0L31 4h3v8l-8 16z"
            />
          </svg>
          RiskSims
        </Link>
        <div className="links">
          {Object.entries({
            "/": "Simulator",
            "/methodology": "Methodology",
            "/about": "About",
          }).map(([href, label]) => (
            <Link
              key={href}
              href={href}
              aria-current={path === href ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
        </div>
        <span className="security">
          <ShieldCheck size={16} /> Runs locally in your browser
        </span>
      </nav>
    </header>
  );
}
