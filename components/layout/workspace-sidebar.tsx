"use client";

import { useMemo, useState, type ComponentType } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  HiBars3BottomLeft,
  HiOutlineBuildingOffice2,
  HiOutlineChatBubbleLeftEllipsis,
  HiOutlineChatBubbleLeftRight,
  HiOutlineClipboardDocumentList,
  HiOutlineCog6Tooth,
  HiOutlineCreditCard,
  HiOutlineDocumentText,
  HiOutlineMegaphone,
  HiOutlineSquares2X2,
  HiOutlineHome,
  HiOutlineKey,
  HiOutlineRectangleStack,
  HiOutlineSparkles,
  HiOutlineTicket,
  HiOutlineShoppingCart,
  HiOutlineUserGroup,
  HiOutlineUsers,
} from "react-icons/hi2";
import { cn } from "@/lib/cn";
import { APP_PATHS, workspacePath } from "@/lib/paths";
import { useActiveWorkspace } from "@/lib/use-active-workspace";
import { resolveWorkspaceIdFromPath } from "@/lib/workspace-session";
import { SidebarUserCard } from "@/components/layout/sidebar-user-card";
import { WorkspaceSwitcher, type WorkspaceRow } from "@/components/layout/workspace-switcher";
import { NavCountBadge } from "@/components/feedback/feedback-nav-badge";
import { isWorkspaceOwner } from "@/components/workspace/workspace-gate";
import { useFeedbackBadgeCount } from "@/lib/use-feedback-badge";
import Image from "next/image";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { useStoredRole } from "@/lib/template-library";

type NavItem = {
  label: string;
  icon: ComponentType<{ className?: string }>;
  href: (workspaceId: string) => string;
  isActive: (pathname: string, workspaceId: string) => boolean;
  /** Route không nằm dưới /app/w/[id] (vd Cài đặt app). */
  appLevel?: boolean;
  /** Ẩn với các role này (user.role viết hoa). */
  hideForRoles?: string[];
  /** Chỉ hiện khi user là OWNER của workspace đang chọn (ẩn cho tới khi biết role). */
  ownerOnly?: boolean;
  /** Hiện số (đỏ) bên phải tên menu. */
  badge?: "feedback";
};

/** Cùng thứ tự & nhãn như layout ban đầu; href map sang route thật trong app. */
const navItems: NavItem[] = [
  {
    label: "Tổng quan",
    icon: HiOutlineHome,
    href: (w) => workspacePath(w, "dashboard"),
    isActive: (p, w) => p === workspacePath(w, "dashboard"),
  },
  {
    label: "Gửi tin",
    icon: HiOutlineChatBubbleLeftRight,
    href: (w) => workspacePath(w, "messages", "send-single"),
    isActive: (p, w) => p.startsWith(workspacePath(w, "messages", "send-single")),
  },
  {
    label: "Nhật ký tin",
    icon: HiOutlineDocumentText,
    href: (w) => workspacePath(w, "messages", "logs"),
    isActive: (p, w) => p.startsWith(workspacePath(w, "messages", "logs")),
  },
  // {
  //   label: "Zalo OA",
  //   icon: HiOutlineDocumentText,
  //   href: (w) => workspacePath(w, "oa"),
  //   isActive: (p, w) => p.startsWith(workspacePath(w, "oa")),
  // },
  // {
  //   label: "Thống kê",
  //   icon: HiOutlineChartBar,
  //   href: (w) => workspacePath(w, "analytics"),
  //   isActive: (p, w) => p.startsWith(workspacePath(w, "analytics")),
  // },
  // {
  //   label: "Mẫu tin nhắn",
  //   icon: HiOutlineRectangleGroup,
  //   href: (w) => workspacePath(w, "templates"),
  //   isActive: (p, w) => p.startsWith(workspacePath(w, "templates")),
  // },
  {
    label: "Thư viện mẫu tin",
    icon: HiOutlineSquares2X2,
    href: (w) => workspacePath(w, "template-library"),
    isActive: (p, w) => p.startsWith(workspacePath(w, "template-library")),
    hideForRoles: ["ADMIN", "STAFF"],
  },
  {
    label: "Chiến dịch",
    icon: HiOutlineMegaphone,
    href: (w) => workspacePath(w, "campaigns"),
    isActive: (p, w) => p.startsWith(workspacePath(w, "campaigns")),
  },
  {
    label: "Thành viên",
    icon: HiOutlineUserGroup,
    href: (w) => workspacePath(w, "members"),
    isActive: (p, w) => p.startsWith(workspacePath(w, "members")),
  },
  {
    label: "Lịch sử hoạt động",
    icon: HiOutlineClipboardDocumentList,
    href: (w) => workspacePath(w, "activity-history"),
    isActive: (p, w) => p.startsWith(workspacePath(w, "activity-history")),
  },
  {
    label: "Gói dịch vụ",
    icon: HiOutlineTicket,
    href: (w) => workspacePath(w, "subscription"),
    isActive: (p, w) => p.startsWith(workspacePath(w, "subscription")),
  },
  {
    // Chỉ OWNER được đọc order (API guide mục 11.2) — MEMBER gọi sẽ 403.
    label: "Đơn hàng",
    icon: HiOutlineShoppingCart,
    href: (w) => workspacePath(w, "orders"),
    isActive: (p, w) => p.startsWith(workspacePath(w, "orders")),
    ownerOnly: true,
  },
  {
    // BR-FEEDBACK-01: chỉ OWNER dùng /feedbacks* (Member/Staff/Admin → 403).
    label: "Góp ý",
    icon: HiOutlineChatBubbleLeftEllipsis,
    href: (w) => workspacePath(w, "feedbacks"),
    isActive: (p, w) => p.startsWith(workspacePath(w, "feedbacks")),
    ownerOnly: true,
    hideForRoles: ["ADMIN", "STAFF"],
    badge: "feedback",
  },
  // {
  //   label: "Ví tiền",
  //   icon: HiOutlineCreditCard,
  //   href: (w) => workspacePath(w, "wallet"),
  //   isActive: (p, w) =>
  //     p.startsWith(workspacePath(w, "wallet")) || p.startsWith(workspacePath(w, "topup")),
  // },
  {
    label: "API Keys",
    icon: HiOutlineKey,
    href: (w) => workspacePath(w, "api-keys"),
    isActive: (p, w) => p.startsWith(workspacePath(w, "api-keys")),
    // API guide mục 10 "API Key Management (owner)".
    ownerOnly: true,
  },
  // {
  //   label: "Cài đặt",
  //   icon: HiOutlineCog6Tooth,
  //   href: () => APP_PATHS.settingsSecurity,
  //   isActive: (p) => p.startsWith("/app/settings"),
  //   appLevel: true,
  // },
];

const adminItems: Array<{
  label: string;
  href: string;
  icon: ComponentType<{ className?: string }>;
  badge?: "feedback";
}> = [
  { label: "Ng\u01b0\u1eddi d\u00f9ng", href: "/admin/users", icon: HiOutlineUsers },
  { label: "Workspaces", href: "/admin/workspaces", icon: HiOutlineRectangleStack },
  { label: "Zalo OAs", href: "/admin/oa-connections", icon: HiOutlineBuildingOffice2 },
  { label: "Gói subscription", href: "/admin/subscription-plans", icon: HiOutlineTicket },
  { label: "Subscriptions", href: "/admin/subscriptions", icon: HiOutlineSparkles },
  { label: "ZBS Templates", href: "/admin/templates", icon: HiOutlineDocumentText },
  { label: "Thư viện mẫu tin", href: "/admin/template-library", icon: HiOutlineSquares2X2 },
  { label: "T\u00e0i kho\u1ea3n c\u00f4ng ty", href: "/admin/money-accounts", icon: HiOutlineCreditCard },
  { label: "\u0110\u01a1n h\u00e0ng", href: "/admin/orders", icon: HiOutlineShoppingCart },
  { label: "L\u1ecbch s\u1eed ho\u1ea1t \u0111\u1ed9ng", href: "/admin/audit-logs", icon: HiOutlineClipboardDocumentList },
  { label: "G\u00f3p \u00fd", href: "/admin/feedbacks", icon: HiOutlineChatBubbleLeftEllipsis, badge: "feedback" },
  { label: "C\u1ea5u h\u00ecnh chung", href: "/admin/config", icon: HiOutlineCog6Tooth },
];

export function WorkspaceSidebar({
  collapsed = false,
  onToggleCollapsed,
}: {
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
}) {
  const pathname = usePathname();
  const { activeWorkspaceId } = useActiveWorkspace();
  const workspaceFromUrl = resolveWorkspaceIdFromPath(pathname);
  const currentWorkspaceId = workspaceFromUrl || activeWorkspaceId;
  const isCompact = collapsed;
  // Đọc role sau khi mount (useStoredRole) để SSR/hydration không lệch → menu theo role luôn hiện đúng.
  const userRole = useStoredRole() ?? "";
  const isAdmin = userRole === "ADMIN";
  // Role trong workspace (OWNER/MEMBER) lấy từ danh sách mà WorkspaceSwitcher đã tải, không gọi API thêm.
  const [workspaces, setWorkspaces] = useState<WorkspaceRow[]>([]);
  const workspaceRole = useMemo(
    () => workspaces.find((w) => w.id === currentWorkspaceId)?.role ?? null,
    [workspaces, currentWorkspaceId],
  );
  const isOwner = isWorkspaceOwner(workspaceRole);
  // Admin: số góp ý chưa trả lời. Owner: số góp ý đã được trả lời mà chưa đọc. Chỉ gọi API khi menu thật sự hiện.
  const feedbackBadge = useFeedbackBadgeCount(
    isAdmin ? "admin" : isOwner ? "owner" : null,
    currentWorkspaceId || undefined,
  );
  const visibleNavItems = navItems.filter(
    (item) => !item.hideForRoles?.includes(userRole) && (!item.ownerOnly || isOwner),
  );

  return (
    <aside
      className={cn(
        "flex shrink-0 flex-col rounded-2xl border border-border/70 bg-linear-to-b from-card/70 to-card/20 shadow-[var(--shadow-soft)] transition-all duration-200",
        isCompact ? "w-[84px] p-3" : "w-[280px] p-5",
      )}
    >
      <div className={cn("mb-4", isCompact ? "flex justify-center" : "")}>
        {!isCompact ? (
          <div className="flex items-center justify-between gap-2">
            <div>
              <Image
                src="/images/comvia-logo-zalo-4x-light.png"
                alt="COMVIA"
                width={199}
                height={46}
                className="cv-light-logo h-[46px] block dark:hidden"
              />
              <Image
                src="/images/comvia-logo-zalo-4x-dark.png"
                alt="COMVIA"
                width={199}
                height={46}
                className="cv-dark-logo h-[46px] hidden dark:block"
              />
            </div>
            <button
              type="button"
              onClick={onToggleCollapsed}
              className="inline-flex size-8 items-center justify-center rounded-lg text-slate-700 transition hover:bg-surface-muted dark:text-white dark:hover:bg-white/10"
              aria-label={collapsed ? "Mở rộng sidebar" : "Thu gọn sidebar"}
            >
              <HiBars3BottomLeft className="size-5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapsed}
            className="inline-flex size-10 items-center justify-center rounded-lg text-slate-700 transition hover:bg-surface-muted dark:text-white dark:hover:bg-white/10"
            aria-label="Mở rộng sidebar"
          >
            <HiBars3BottomLeft className="size-5" />
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col">
        <WorkspaceSwitcher
          className="mb-6"
          compact={isCompact}
          onListChange={setWorkspaces}
        />

        <nav className="space-y-1">
          {visibleNavItems.map((item) => {
            const href = item.appLevel
              ? item.href("")
              : currentWorkspaceId
                ? item.href(currentWorkspaceId)
                : APP_PATHS.workspaces;
            const active = item.appLevel
              ? item.isActive(pathname, currentWorkspaceId)
              : currentWorkspaceId
                ? item.isActive(pathname, currentWorkspaceId)
                : false;
            const Icon = item.icon;

            return (
              <Link
                key={item.label}
                href={href}
                className={cn(
                  "relative flex items-center rounded-lg border-transparent py-2 text-sm font-semibold text-muted-foreground transition",
                  isCompact ? "justify-center px-2" : "gap-3 px-4",
                  active
                    ? "border-border/70 bg-surface-muted text-secondary shadow-[inset_3px_0_0_0_var(--color-primary)]"
                    : "hover:border-border/60 hover:bg-surface-muted/70 hover:text-foreground",
                  !item.appLevel && !currentWorkspaceId && "opacity-80",
                )}
                title={isCompact ? item.label : undefined}
              >
                <Icon className="size-[20px] shrink-0" />
                {!isCompact ? item.label : null}
                {item.badge === "feedback" ? <NavCountBadge count={feedbackBadge} compact={isCompact} /> : null}
              </Link>
            );
          })}
        </nav>

        {isAdmin ? (
          <div className="pt-4">
            <div className="border-t border-border/70 pt-3">
              <div
                className={cn(
                  "flex w-full items-center rounded-lg py-2 text-sm font-semibold text-muted-foreground",
                  isCompact ? "justify-center px-2" : "gap-3 px-4",
                  pathname.startsWith("/admin") &&
                    "bg-surface-muted text-secondary shadow-[inset_3px_0_0_0_var(--color-primary)]",
                )}
                title={isCompact ? "Qu\u1ea3n tr\u1ecb" : undefined}
              >
                <HiOutlineCog6Tooth className="size-5 shrink-0" />
                {!isCompact ? <span className="flex-1 text-left">{"Qu\u1ea3n tr\u1ecb"}</span> : null}
              </div>

              {!isCompact ? (
                <div className="mt-1 space-y-1 pl-3">
                  {adminItems.map((item) => {
                    const Icon = item.icon;
                    const active = pathname === item.href || pathname.startsWith(item.href + "/");

                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={cn(
                          "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition hover:bg-surface-muted/70 hover:text-foreground",
                          active && "bg-surface-muted text-secondary",
                        )}
                      >
                        <Icon className="size-4 shrink-0" />
                        {item.label}
                        {item.badge === "feedback" ? <NavCountBadge count={feedbackBadge} /> : null}
                      </Link>
                    );
                  })}
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
      <ThemeToggle variant="switch" className="mb-3 self-center" />
      <SidebarUserCard compact={isCompact} />
    </aside>
  );
}
