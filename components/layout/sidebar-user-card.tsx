"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { HiArrowRightOnRectangle, HiOutlineShieldCheck, HiOutlineUserCircle } from "react-icons/hi2";
import { Button } from "@/components/ui/button";
import { clearAuthSession, getAccessToken, getStoredUser, type StoredUser } from "@/lib/auth";
import { comviaFetch } from "@/lib/comviaFetch";
import { APP_PATHS } from "@/lib/paths";
import { clearActiveWorkspace } from "@/lib/workspace-session";

function initials(fullName?: string, email?: string) {
  const s = (fullName ?? email ?? "?").trim();
  const parts = s.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  return s.slice(0, 2).toUpperCase();
}

export function SidebarUserCard({
  compact = false,
  /** Không link sang `/app/profile` — dùng trong shell admin/staff (`FRONTEND_SITEMAP_ADMIN_STAFF.mdc`). */
  variant = "tenant",
}: {
  compact?: boolean;
  variant?: "tenant" | "internal";
}) {
  const router = useRouter();
  const [user, setUser] = useState<StoredUser | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUser(getStoredUser());
  }, []);

  async function logout() {
    const token = getAccessToken();
    try {
      // ISSUE-003: thu hồi refreshToken phía BE. Lỗi gì cũng vẫn đăng xuất local bên dưới.
      if (token) await comviaFetch("/auth/logout", { method: "POST", token });
    } catch {
      // bỏ qua — accessToken hiện tại tự hết hạn tự nhiên theo thiết kế.
    } finally {
      clearActiveWorkspace();
      clearAuthSession();
      router.replace("/auth/login");
    }
  }

  const name = user?.fullName ?? user?.email ?? "Tài khoản";
  const label = initials(user?.fullName, user?.email);
  const isStaff = user?.role?.toUpperCase() === "STAFF";
  // Tenant: link "Tài khoản" → /app/profile (đổi mật khẩu nằm trong trang hồ sơ).
  // Shell nội bộ: chỉ Staff có link "Bảo mật" → trang bảo mật của staff.
  const accountLink =
    variant === "tenant"
      ? { href: APP_PATHS.profile, label: "Tài khoản", icon: HiOutlineUserCircle }
      : isStaff
        ? { href: APP_PATHS.staffSettingsSecurity, label: "Bảo mật", icon: HiOutlineShieldCheck }
        : null;

  if (compact) {
    return (
      <div className="mt-auto rounded-xl bg-card/80 p-2 shadow-(--shadow-soft)">
        {variant === "tenant" ? (
          <Link
            href={APP_PATHS.profile}
            className="flex items-center justify-center rounded-lg p-1 transition hover:bg-surface-muted/60"
            title={name}
          >
            <div className="inline-flex size-10 items-center justify-center overflow-hidden rounded-full bg-surface-muted text-sm font-semibold text-foreground">
              {label}
            </div>
          </Link>
        ) : (
          <div className="flex items-center justify-center rounded-lg p-1" title={name}>
            <div className="inline-flex size-10 items-center justify-center overflow-hidden rounded-full bg-surface-muted text-sm font-semibold text-foreground">
              {label}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="mt-auto rounded-2xl border-border/70 bg-card/80 p-2 shadow-(--shadow-soft)">
      {variant === "tenant" ? (
        <Link
          href={APP_PATHS.profile}
          className="mb-0 flex items-center gap-3 rounded-xl p-1 transition hover:bg-surface-muted/60"
        >
          <div className="inline-flex size-11 items-center justify-center overflow-hidden rounded-full bg-blue-200 text-md font-semibold text-black">
            {label}
          </div>
          <div className="min-w-0">
            <p className="truncate text-md font-semibold leading-none text-foreground">{name}</p>
            <p className="mt-1 text-xs font-semibold leading-none uppercase tracking-[0.14em] text-primary">
              {user?.role ?? "USER"}
            </p>
          </div>
        </Link>
      ) : (
        <div className="mb-1 flex items-center gap-3 rounded-xl p-1">
          <div className="inline-flex size-11 items-center justify-center overflow-hidden rounded-full bg-blue-200 text-md font-semibold text-black">
            {label}
          </div>
          <div className="min-w-0">
            <p className="truncate text-md font-semibold leading-none text-foreground">{name}</p>
            <p className="mt-1 text-xs font-semibold leading-none uppercase tracking-[0.14em] text-primary">
              {user?.role ?? "USER"}
            </p>
          </div>
        </div>
      )}

      {accountLink ? (
        <Link
          href={accountLink.href}
          className="mb-0 flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-medium text-muted-foreground transition hover:text-foreground"
        >
          <accountLink.icon className="size-4 shrink-0" />
          {accountLink.label}
        </Link>
      ) : null}

      <div>
        <Button
          type="button"
          variant="ghost"
          icon={<HiArrowRightOnRectangle className="size-4" />}
          className="h-[26px] cursor-pointer hover:text-foreground justify-start pl-2 whitespace-nowrap bg-transparent hover:bg-transparent"
          onClick={() => void logout()}
        >
          Đăng xuất
        </Button>
      </div>
    </div>
  );
}
