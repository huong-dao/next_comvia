"use client";

import { useCallback, useMemo, useState } from "react";
import {
  HiOutlineArrowTopRightOnSquare,
  HiOutlineNoSymbol,
  HiOutlineRectangleStack,
  HiOutlineTicket,
  HiOutlineWallet,
} from "react-icons/hi2";
import { FilterCard, FilterField } from "@/components/app/filter-card";
import { PageHeader } from "@/components/app/page-header";
import { PageError, PageLoading } from "@/components/app/page-state";
import { AdminRoleGate } from "@/components/admin/role-gate";
import {
  WalletAdjustmentModal,
  type WalletAdjustmentResult,
} from "@/components/admin/wallet-adjustment-modal";
import { SubscriptionGrantModal } from "@/components/admin/subscription-grant-modal";
import { useAlertModal } from "@/components/ui/alert-modal";
import { EntityStatusBadge } from "@/components/ui/entity-status-badge";
import { Input, Select } from "@/components/ui/input";
import { MenuActions } from "@/components/ui/menu-actions";
import { PaginationBar } from "@/components/ui/pagination-bar";
import { SimpleTable } from "@/components/ui/simple-table";
import { StatusBadge } from "@/components/ui/status-badge";
import { ComviaApiError, comviaFetch } from "@/lib/comviaFetch";
import { getAccessToken, getStoredUser, type ImpersonationMeta, type StoredUser } from "@/lib/auth";
import { formatDateOnly, formatDateTime, type AdminSubscription } from "@/lib/subscription";
import { useComviaQuery } from "@/lib/use-comvia-query";
import { formatVND, formatVNDOrDash } from "@/lib/utils";

const PAGE_SIZE = 30;
const STATUS_OPTIONS = [
  { value: "", label: "Tất cả" },
  { value: "ACTIVE", label: "KÍCH HOẠT" },
  { value: "DISABLED", label: "NGỪNG KÍCH HOẠT" },
  { value: "SUSPENDED", label: "TẠM NGỪNG" },
  { value: "DELETED", label: "ĐÃ XÓA" },
];

type WsOwner = {
  id: string;
  fullName?: string | null;
  email?: string | null;
  /** SĐT lấy từ hồ sơ xuất hóa đơn của workspace, KHÔNG phải SĐT đăng ký của user. */
  billingPhone?: string | null;
};

type WsSubscription = {
  state: "ACTIVE" | "UPCOMING" | "EXPIRED";
  startsAt: string;
  endsAt: string;
  planName?: string | null;
};

type WsRow = {
  id: string;
  name?: string;
  slug?: string;
  ownerUserId?: string;
  status?: string;
  createdAt?: string;
  owner?: WsOwner | null;
  /** Số dư ví của owner (VND). Ví gắn với user nên các workspace cùng owner hiện cùng số dư. */
  walletBalance?: number | null;
  /** `null` = workspace chưa từng có gói. */
  subscription?: WsSubscription | null;
};

const SUBSCRIPTION_BADGE: Record<WsSubscription["state"], { label: string; tone: "active" | "pending" | "error" }> = {
  ACTIVE: { label: "Có", tone: "active" },
  UPCOMING: { label: "Sắp bắt đầu", tone: "pending" },
  EXPIRED: { label: "Hết hạn", tone: "error" },
};

type WsListResponse = {
  data: WsRow[];
  meta: { page: number; limit: number; total: number; totalPages: number };
};

type ImpersonateResponse = {
  accessToken: string;
  tokenType?: string;
  expiresInMinutes: number;
  workspace: { id: string; name?: string; slug?: string };
  owner: { id: string; email?: string; fullName?: string };
};

type AppliedFilters = { keyword: string; status: string; ownerUserId: string };

const initialFilters = (): AppliedFilters => ({ keyword: "", status: "", ownerUserId: "" });

export default function AdminWorkspacesPage() {
  const { showAlert } = useAlertModal();
  const [page, setPage] = useState(1);
  const [applied, setApplied] = useState<AppliedFilters>(initialFilters);
  const [draft, setDraft] = useState<AppliedFilters>(initialFilters);
  const [busy, setBusy] = useState<string | null>(null);
  const [impersonating, setImpersonating] = useState<string | null>(null);
  const [adjustTarget, setAdjustTarget] = useState<WsRow | null>(null);
  const [grantTarget, setGrantTarget] = useState<WsRow | null>(null);

  const qs = useMemo(() => {
    const p = new URLSearchParams();
    p.set("page", String(page));
    p.set("limit", String(PAGE_SIZE));
    if (applied.keyword.trim()) p.set("keyword", applied.keyword.trim());
    if (applied.status) p.set("status", applied.status);
    if (applied.ownerUserId.trim()) p.set("ownerUserId", applied.ownerUserId.trim());
    return p.toString();
  }, [page, applied]);

  const fetcher = useCallback(
    (token: string) => comviaFetch<WsListResponse>(`/admin/workspaces?${qs}`, { token }),
    [qs],
  );
  const { data, loading, error, refetch } = useComviaQuery(true, fetcher);
  const rows = data?.data ?? [];
  const meta = data?.meta;

  function applyFilters() {
    setApplied({ ...draft });
    setPage(1);
  }

  async function disable(wsId: string) {
    if (!confirm("Disable workspace này?")) return;
    const token = getAccessToken();
    if (!token) return;
    setBusy(wsId);
    try {
      await comviaFetch(`/admin/workspaces/${wsId}/disable`, { method: "PATCH", token });
      void refetch();
    } catch (e) {
      alert(e instanceof ComviaApiError ? e.message : "Lỗi");
    } finally {
      setBusy(null);
    }
  }

  /**
   * ISSUE-006: điều chỉnh ví xong — báo số dư mới để admin đối chiếu ngay (bút toán đã ghi,
   * không có bước hoàn tác). Refetch danh sách để trạng thái workspace luôn khớp backend.
   */
  function handleAdjusted(result: WalletAdjustmentResult) {
    setAdjustTarget(null);
    const sign = result.direction === "CREDIT" ? "+" : "−";
    showAlert({
      type: "success",
      title: "Đã điều chỉnh số dư ví",
      message: `${sign}${formatVND(Number(result.amount))} · Số dư ví của owner: ${formatVND(
        Number(result.balanceBefore),
      )} → ${formatVND(Number(result.balanceAfter))}`,
    });
    void refetch();
  }

  /** Cấp tay xong: báo hiệu lực của kỳ vừa cấp để admin đối chiếu (không có bước hoàn tác ngoài sửa/thu hồi kỳ). */
  function handleGranted(result: AdminSubscription) {
    setGrantTarget(null);
    showAlert({
      type: "success",
      title: "Đã cấp gói",
      message: `${result.plan.name} cho ${result.workspace.name ?? result.workspace.id}: ${formatDateTime(result.startsAt)} – ${formatDateTime(result.endsAt)}.`,
    });
  }

  /**
   * ISSUE-002: mở tab mới đăng nhập hộ Owner của workspace. Token KHÔNG đi
   * qua query string (dữ liệu nhạy cảm) — truyền sang tab mới bằng
   * `postMessage` sau khi tab đó báo sẵn sàng, theo đúng contract
   * `FRONTEND_ADMIN_ROUTER_API_MAP.mdc` mục 3.
   */
  async function impersonateOwner(ws: WsRow) {
    const newTab = window.open("/auth/impersonate", "_blank");
    if (!newTab) {
      alert("Trình duyệt đã chặn mở tab mới. Vui lòng cho phép popup cho trang này rồi thử lại.");
      return;
    }

    let childReady = false;
    let pendingMessage: Record<string, unknown> | null = null;

    function sendIfReady() {
      if (childReady && pendingMessage) {
        newTab!.postMessage(pendingMessage, window.location.origin);
        window.removeEventListener("message", onMessage);
        window.clearTimeout(timeoutId);
      }
    }

    function onMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin || event.source !== newTab) return;
      if ((event.data as { type?: string } | undefined)?.type === "comvia:impersonate-ready") {
        childReady = true;
        sendIfReady();
      }
    }
    window.addEventListener("message", onMessage);
    const timeoutId = window.setTimeout(() => window.removeEventListener("message", onMessage), 20000);

    const token = getAccessToken();
    if (!token) return;
    setImpersonating(ws.id);
    try {
      const response = await comviaFetch<ImpersonateResponse>(`/admin/workspaces/${ws.id}/impersonate`, {
        method: "POST",
        token,
      });
      const adminUser: StoredUser | null = getStoredUser();
      const meta: ImpersonationMeta = {
        workspaceId: response.workspace.id,
        workspaceName: response.workspace.name,
        adminId: adminUser?.id,
        adminEmail: adminUser?.email,
        adminFullName: adminUser?.fullName,
        expiresAt: Date.now() + response.expiresInMinutes * 60_000,
      };
      pendingMessage = {
        type: "comvia:impersonate-token",
        accessToken: response.accessToken,
        user: { id: response.owner.id, email: response.owner.email, fullName: response.owner.fullName, role: "OWNER" },
        meta,
      };
      sendIfReady();
    } catch (e) {
      pendingMessage = {
        type: "comvia:impersonate-error",
        message: e instanceof ComviaApiError ? e.message : "Không đăng nhập hộ được.",
      };
      sendIfReady();
    } finally {
      setImpersonating(null);
    }
  }

  return (
    <AdminRoleGate>
      {loading && !data ? <PageLoading /> : null}
      {error && !data ? <PageError message={error} onRetry={() => void refetch()} /> : null}
      {data ? (
        <div>
          <PageHeader title="Workspaces" />

          <FilterCard onApply={applyFilters} onRefresh={() => void refetch()}>
            <FilterField label="Tên hoặc slug" htmlFor="ws-filter-keyword" className="grow">
              <Input
                id="ws-filter-keyword"
                value={draft.keyword}
                onChange={(e) => setDraft((d) => ({ ...d, keyword: e.target.value }))}
                placeholder="Tên workspace"
                className="max-w-md"
              />
            </FilterField>
            <FilterField label="Trạng thái" htmlFor="ws-filter-status">
              <Select
                id="ws-filter-status"
                value={draft.status}
                onChange={(e) => setDraft((d) => ({ ...d, status: e.target.value }))}
                className="max-w-[180px]"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </FilterField>
          </FilterCard>

          <SimpleTable
            rows={rows}
            getRowKey={(r) => r.id}
            columns={[
              { key: "n", header: "Tên", cell: (r) => r.name ?? "—" },
              {
                key: "o",
                header: "Owner",
                cell: (r) => {
                  const o = r.owner;
                  if (!o) return "—";
                  return (
                    <div className="min-w-[180px] space-y-0.5">
                      <p className="font-medium text-foreground">{o.fullName || "—"}</p>
                      <p className="break-all text-xs text-muted-foreground">{o.email || "—"}</p>
                      <p className="text-xs text-muted-foreground" title="Lấy từ hồ sơ xuất hóa đơn của workspace">
                        SĐT hóa đơn: {o.billingPhone || "—"}
                      </p>
                    </div>
                  );
                },
              },
              {
                key: "w",
                header: "Ví",
                cell: (r) => (
                  <span className="whitespace-nowrap font-medium">{formatVNDOrDash(r.walletBalance)}</span>
                ),
              },
              {
                key: "sub",
                header: "Subscription",
                cell: (r) => {
                  const sub = r.subscription;
                  if (!sub) return <StatusBadge tone="neutral">Không</StatusBadge>;
                  const badge = SUBSCRIPTION_BADGE[sub.state];
                  return (
                    <div className="space-y-1">
                      <StatusBadge tone={badge.tone}>{badge.label}</StatusBadge>
                      {sub.planName ? <p className="text-xs font-medium text-foreground">{sub.planName}</p> : null}
                      <p className="whitespace-nowrap text-xs text-muted-foreground">
                        Bắt đầu: {formatDateOnly(sub.startsAt)}
                      </p>
                      <p className="whitespace-nowrap text-xs text-muted-foreground">
                        Kết thúc: {formatDateOnly(sub.endsAt)}
                      </p>
                    </div>
                  );
                },
              },
              {
                key: "st",
                header: "Trạng thái",
                cell: (r) => (r.status ? <EntityStatusBadge value={r.status} /> : "—"),
              },
              {
                key: "c",
                header: "Ngày tạo",
                cell: (r) => (r.createdAt ? new Date(r.createdAt).toLocaleString() : "—"),
              },
              {
                key: "a",
                header: "",
                cell: (r) => {
                  const inactive = (r.status ?? "").toUpperCase() !== "ACTIVE";
                  return (
                    <div className="flex items-center justify-end">
                      <MenuActions
                        aria-label={`Thao tác cho workspace ${r.name ?? r.id}`}
                        items={[
                          {
                            key: "grant",
                            label: "Cấp gói",
                            icon: <HiOutlineTicket className="size-4" />,
                            title: "Cấp tay một kỳ subscription (không qua thanh toán).",
                            onClick: () => setGrantTarget(r),
                          },
                          {
                            key: "subscriptions",
                            label: "Gói đã cấp",
                            icon: <HiOutlineRectangleStack className="size-4" />,
                            href: `/admin/subscriptions?workspaceId=${encodeURIComponent(r.id)}`,
                          },
                          {
                            key: "balance",
                            label: "Số dư",
                            icon: <HiOutlineWallet className="size-4" />,
                            disabled: inactive,
                            title: inactive
                              ? "Chỉ điều chỉnh được ví của workspace đang ACTIVE."
                              : "Cộng/trừ số dư ví của owner workspace này.",
                            onClick: () => setAdjustTarget(r),
                          },
                          {
                            key: "impersonate",
                            label: impersonating === r.id ? "Đang mở..." : "Đăng nhập",
                            icon: <HiOutlineArrowTopRightOnSquare className="size-4" />,
                            disabled: impersonating === r.id || inactive,
                            title: inactive ? "Chỉ đăng nhập hộ được workspace đang ACTIVE." : undefined,
                            onClick: () => void impersonateOwner(r),
                          },
                          {
                            key: "disable",
                            label: "Ngừng kích hoạt",
                            icon: <HiOutlineNoSymbol className="size-4" />,
                            danger: true,
                            disabled: busy === r.id,
                            onClick: () => void disable(r.id),
                          },
                        ]}
                      />
                    </div>
                  );
                },
              },
            ]}
          />

          <div className="mt-4 space-y-4 border-t border-border/60 pt-4">
            <p className="text-center text-sm text-muted-foreground">
              Hiển thị{" "}
              {meta && meta.total > 0
                ? `${(meta.page - 1) * meta.limit + 1}–${Math.min(meta.page * meta.limit, meta.total)}`
                : "0"}{" "}
              trong {meta?.total ?? 0} workspace
            </p>
            <PaginationBar
              currentPage={page}
              totalPages={meta?.totalPages ?? 0}
              onPageChange={setPage}
              ariaLabel="Phân trang danh sách workspace"
            />
          </div>

          {/* `key` theo workspace: mỗi lần mở là một instance mới nên số tiền/lý do của
              lần trước không bao giờ dính sang workspace khác. */}
          {grantTarget ? (
            <SubscriptionGrantModal
              key={grantTarget.id}
              workspace={{ id: grantTarget.id, name: grantTarget.name }}
              onClose={() => setGrantTarget(null)}
              onGranted={handleGranted}
            />
          ) : null}

          {adjustTarget ? (
            <WalletAdjustmentModal
              key={adjustTarget.id}
              workspace={adjustTarget}
              onClose={() => setAdjustTarget(null)}
              onAdjusted={handleAdjusted}
            />
          ) : null}
        </div>
      ) : null}
    </AdminRoleGate>
  );
}
