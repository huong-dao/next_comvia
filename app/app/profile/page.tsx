"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { HiOutlineLockClosed } from "react-icons/hi2";
import { PageHeader } from "@/components/app/page-header";
import { PageError, PageLoading } from "@/components/app/page-state";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { CopyableInfoRow } from "@/components/ui/copyable-info-row";
import { EntityStatusBadge } from "@/components/ui/entity-status-badge";
import {
  WorkspaceBillingBlock,
  canManageWorkspace,
  type WorkspaceBillingState,
  type WorkspaceDetail,
  type WorkspaceListItem,
} from "@/components/workspace/workspace-billing-summary";
import { getAccessToken } from "@/lib/auth";
import { comviaFetch } from "@/lib/comviaFetch";
import { APP_PATHS, workspacePath } from "@/lib/paths";
import { resolveStatusLabel } from "@/lib/status-labels";
import { formatDateTime } from "@/lib/subscription";
import { useActiveWorkspace } from "@/lib/use-active-workspace";
import { useComviaQuery } from "@/lib/use-comvia-query";

/** Response `GET /auth/me` (FRONTEND_API_GUIDE mục 3.4). */
type MeResponse = {
  id: string;
  email?: string;
  fullName?: string;
  role?: string;
  status?: string;
  createdAt?: string;
  isImpersonation?: boolean;
  impersonatedByAdmin?: { id: string; email?: string; fullName?: string } | null;
};

function InfoField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
      <div className="mt-1 break-words text-sm text-foreground">{children}</div>
    </div>
  );
}

/**
 * Workspace đang chọn mà user là Owner (không DELETED) + billing của nó. `null` khi không có
 * workspace đang chọn, user chỉ là Member, hoặc không tải được danh sách → không hiện card.
 */
function useOwnedActiveWorkspace(activeWorkspaceId: string) {
  // Gắn theo id workspace để khi đổi workspace không hiện dữ liệu cũ (không cần reset trong effect).
  const [state, setState] = useState<{
    forId: string;
    workspace: WorkspaceListItem;
    billing?: WorkspaceBillingState;
  } | null>(null);

  useEffect(() => {
    const token = getAccessToken();
    if (!activeWorkspaceId || !token) return;
    let cancelled = false;

    void (async () => {
      let ws: WorkspaceListItem | undefined;
      try {
        const list = await comviaFetch<WorkspaceListItem[]>("/workspaces", { token });
        ws = list.find((w) => w.id === activeWorkspaceId);
      } catch {
        return;
      }
      // Chỉ Owner mới thấy card workspace hiện tại; Member chỉ thấy hồ sơ cá nhân.
      if (cancelled || !ws || !canManageWorkspace(ws)) return;
      const owned = ws;
      setState({ forId: activeWorkspaceId, workspace: owned });
      let billing: WorkspaceBillingState;
      try {
        const detail = await comviaFetch<WorkspaceDetail>(`/workspaces/${owned.id}`, { token });
        billing = { status: "ok", billing: detail.billingProfile ?? null };
      } catch {
        billing = { status: "error" };
      }
      if (!cancelled) setState({ forId: activeWorkspaceId, workspace: owned, billing });
    })();

    return () => {
      cancelled = true;
    };
  }, [activeWorkspaceId]);

  const current = state && state.forId === activeWorkspaceId ? state : null;
  return { workspace: current?.workspace ?? null, billing: current?.billing };
}

export default function ProfilePage() {
  const fetcher = useCallback((token: string) => comviaFetch<MeResponse>("/auth/me", { token }), []);
  const { data, loading, error, refetch } = useComviaQuery(true, fetcher);
  const { activeWorkspaceId } = useActiveWorkspace();
  const { workspace, billing } = useOwnedActiveWorkspace(activeWorkspaceId);

  if (loading) return <PageLoading />;
  if (error && !data) return <PageError message={error} onRetry={() => void refetch()} />;

  const user = data;
  const impersonator = user?.isImpersonation ? user.impersonatedByAdmin : null;

  return (
    <div>
      <PageHeader eyebrow="Tài khoản" title="Hồ sơ" />

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card className="space-y-4">
          <CardTitle>Thông tin cá nhân</CardTitle>
          <div className="grid gap-4 sm:grid-cols-2">
            <InfoField label="Họ tên">{user?.fullName || "—"}</InfoField>
            {user?.email ? (
              <CopyableInfoRow label="Email" value={user.email} />
            ) : (
              <InfoField label="Email">—</InfoField>
            )}
            <InfoField label="Vai trò hệ thống">{user?.role ? resolveStatusLabel(user.role) : "—"}</InfoField>
            <InfoField label="Trạng thái">
              {user?.status ? <EntityStatusBadge value={user.status} /> : <span className="text-muted-foreground">—</span>}
            </InfoField>
            <InfoField label="Ngày tạo">{formatDateTime(user?.createdAt)}</InfoField>
            {user?.id ? (
              <CopyableInfoRow
                label="Mã tài khoản"
                value={user.id}
                display={<span className="font-mono text-xs">{user.id}</span>}
              />
            ) : null}
          </div>
          {user?.isImpersonation ? (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-700">
              Phiên này đang được đăng nhập hộ
              {impersonator ? ` bởi ${impersonator.fullName || impersonator.email || "quản trị viên"}` : ""}.
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2 border-t border-border/60 pt-4">
            <Button asChild size="sm" icon={<HiOutlineLockClosed className="size-4" />}>
              <Link href={APP_PATHS.settingsSecurity}>Đổi mật khẩu</Link>
            </Button>
          </div>
        </Card>

        {workspace ? (
          <Card className="space-y-4">
            <CardTitle>Workspace hiện tại</CardTitle>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="break-words text-lg font-semibold text-foreground">{workspace.name}</p>
                {workspace.slug ? <p className="text-xs text-muted-foreground">{workspace.slug}</p> : null}
              </div>
              {workspace.status ? <EntityStatusBadge value={workspace.status} /> : null}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <InfoField label="Vai trò">{workspace.role ? resolveStatusLabel(workspace.role) : "—"}</InfoField>
              <InfoField label="Tham gia">{formatDateTime(workspace.joinedAt)}</InfoField>
            </div>
            <WorkspaceBillingBlock state={billing} />
            <div className="flex flex-wrap gap-2 border-t border-border/60 pt-4">
              <Button asChild size="sm">
                <Link href={workspacePath(workspace.id, "dashboard")}>Vào workspace</Link>
              </Button>
              <Button asChild size="sm" variant="ghost">
                <Link href={APP_PATHS.workspaces}>Quản lý workspace</Link>
              </Button>
            </div>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
