"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileCheck2, ShieldCheck, ArrowRight } from "lucide-react";
import { APP_NAME } from "@/lib/config";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "./ThemeToggle";

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="group flex items-center gap-2.5 focus:outline-none">
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-700 text-white shadow-sm ring-1 ring-indigo-800/10 transition group-hover:bg-indigo-600 dark:bg-indigo-500 dark:ring-indigo-400/20 dark:group-hover:bg-indigo-400">
        <FileCheck2 className="h-4.5 w-4.5" strokeWidth={2.2} />
      </div>
      <div className="flex items-center gap-2">
        <span className="text-[15px] font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          {APP_NAME}
        </span>
        {!compact && (
          <span className="hidden rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wide text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300 sm:inline-flex">
            100% Free
          </span>
        )}
      </div>
    </Link>
  );
}

export function Navbar() {
  const pathname = usePathname();
  const isWorkspace = pathname?.startsWith("/workspace");

  return (
    <header className="sticky top-0 z-40 shrink-0 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800/90 dark:bg-[#182016]/90">
      <div
        className={cn(
          "mx-auto flex h-14 items-center justify-between px-4 sm:px-6",
          isWorkspace ? "max-w-[1920px]" : "max-w-7xl"
        )}
      >
        <div className="flex items-center gap-7">
          <BrandMark />
          <nav className="hidden items-center gap-1 md:flex">
            <NavLink href="/" active={pathname === "/"}>
              Overview
            </NavLink>
            <NavLink href="/studio" active={pathname?.startsWith("/studio") ?? false}>
              Upload Studio
            </NavLink>
            <NavLink
              href="/workspace?sample=apa-imrad"
              active={pathname?.startsWith("/workspace") ?? false}
            >
              Audit Workspace
            </NavLink>
            <NavLink href="/guides" active={pathname?.startsWith("/guides") ?? false}>
              Guides
            </NavLink>
            <NavLink href="/privacy" active={pathname?.startsWith("/privacy") ?? false}>
              Privacy
            </NavLink>
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:border-slate-700/80 dark:bg-slate-800/70 dark:text-slate-300 lg:flex">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            Private by design. No model training.
          </div>
          <ThemeToggle />
          {!isWorkspace && (
            <Link
              href="/studio"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 dark:bg-indigo-500 dark:hover:bg-indigo-400"
            >
              Audit Draft
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

function NavLink({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "rounded-md px-3 py-1.5 text-xs font-medium transition",
        active
          ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
      )}
    >
      {children}
    </Link>
  );
}
