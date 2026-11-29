"use client";

import {
  ArrowLeftRight,
  LogOut,
  FileUp,
  LayoutDashboard,
  PiggyBank,
  Settings,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { cn } from "@/lib/cn";
import { logout } from "@/server/actions/auth";
import { GlassButton } from "./glass/glass-button";
import { ThemeToggle } from "./theme-toggle";
import { QuickAddButton } from "./transactions/quick-add";

// Thanh dưới (điện thoại) chỉ giữ việc làm hằng ngày; "Nhập sao kê" (mỗi tháng) vào từ trang Giao dịch và Cài đặt.
const NAV_ITEMS = [
  { href: "/dashboard", label: "Tổng quan", icon: LayoutDashboard },
  { href: "/transactions", label: "Giao dịch", icon: ArrowLeftRight },
  { href: "/import", label: "Nhập sao kê", icon: FileUp, sidebarOnly: true },
  { href: "/budgets", label: "Ngân sách", icon: PiggyBank },
  { href: "/settings", label: "Cài đặt", icon: Settings },
] as const;

type NavItem = (typeof NAV_ITEMS)[number];
const BOTTOM_ITEMS = NAV_ITEMS.filter((i) => !("sidebarOnly" in i));

function NavLinks({
  layout,
  pathname,
  items,
}: {
  layout: "sidebar" | "bottom";
  pathname?: string;
  items: readonly NavItem[];
}) {
  return items.map(({ href, label, icon: Icon }) => {
    const active = pathname?.startsWith(href) ?? false;
    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex items-center rounded-xl transition focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none",
          layout === "sidebar"
            ? "gap-3 px-3 py-2.5 text-sm"
            : "flex-1 flex-col gap-1 py-2 text-[11px] leading-none",
          active
            ? "bg-accent text-accent-fg"
            : "text-fg-muted hover:bg-white/10 hover:text-fg",
        )}
      >
        <Icon className="size-5 shrink-0" aria-hidden />
        <span>{label}</span>
      </Link>
    );
  });
}

type LinksProps = { layout: "sidebar" | "bottom"; items: readonly NavItem[] };

function ActiveNavLinks(props: LinksProps) {
  const pathname = usePathname();
  return <NavLinks {...props} pathname={pathname} />;
}

function Links(props: LinksProps) {
  // Suspense: với cacheComponents, usePathname có thể phải chờ ở route động.
  return (
    <Suspense fallback={<NavLinks {...props} />}>
      <ActiveNavLinks {...props} />
    </Suspense>
  );
}

export function Sidebar() {
  return (
    <aside className="glass fixed inset-y-4 left-4 hidden w-60 flex-col rounded-2xl p-4 md:flex">
      <p className="px-3 pb-4 text-lg font-semibold">Tài chính</p>
      <div className="pb-4">
        <QuickAddButton />
      </div>
      <nav aria-label="Điều hướng chính" className="flex flex-col gap-1">
        <Links layout="sidebar" items={NAV_ITEMS} />
      </nav>
      <div className="mt-auto flex flex-col items-start gap-2">
        <ThemeToggle />
        <LogoutButton />
      </div>
    </aside>
  );
}

export function BottomNav() {
  return (
    <nav
      aria-label="Điều hướng chính"
      className="glass fixed inset-x-2 bottom-2 z-30 flex gap-1 rounded-2xl p-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] md:hidden"
    >
      <Links layout="bottom" items={BOTTOM_ITEMS.slice(0, 2)} />
      <QuickAddButton variant="fab" />
      <Links layout="bottom" items={BOTTOM_ITEMS.slice(2)} />
    </nav>
  );
}

export function LogoutButton() {
  return (
    <form action={logout}>
      <GlassButton type="submit">
        <LogOut className="size-4" aria-hidden />
        Đăng xuất
      </GlassButton>
    </form>
  );
}
