"use client";

import { useEffect, useState } from "react";
import { getAccessToken } from "@/lib/auth";
import { comviaFetch } from "@/lib/comviaFetch";
import type { FeedbackListResponse } from "@/lib/feedback";
import { workspaceHeader } from "@/lib/subscription";

/** Các trang Góp ý phát sự kiện này sau khi đổi trạng thái đọc/trả lời để badge cập nhật ngay, khỏi chờ polling. */
const REFRESH_EVENT = "comvia:feedback-badge-refresh";
const POLL_INTERVAL_MS = 60_000;

export function notifyFeedbackBadgeRefresh() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(REFRESH_EVENT));
}

export type FeedbackBadgeKind = "owner" | "admin";

/**
 * Số hiển thị trên menu "Góp ý".
 * - `owner`: số góp ý đã được trả lời mà Owner chưa đọc (`GET /feedbacks/unread-count`, theo user, không theo workspace).
 * - `admin`: số góp ý chưa được trả lời (`meta.total` của `GET /admin/feedbacks?status=PENDING&limit=1`).
 * Lỗi mạng/quyền bị bỏ qua có chủ ý: badge chỉ là phần phụ, không được làm hỏng sidebar.
 */
export function useFeedbackBadgeCount(kind: FeedbackBadgeKind | null, workspaceId?: string) {
  const [count, setCount] = useState(0);
  const enabled = kind === "admin" || (kind === "owner" && Boolean(workspaceId));

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;

    async function load() {
      const token = getAccessToken();
      if (!token) return;
      try {
        const next =
          kind === "owner"
            ? (
                await comviaFetch<{ count: number }>("/feedbacks/unread-count", {
                  token,
                  headers: workspaceHeader(workspaceId as string),
                })
              ).count
            : (await comviaFetch<FeedbackListResponse>("/admin/feedbacks?status=PENDING&limit=1", { token })).meta
                .total;
        if (!cancelled && typeof next === "number") setCount(next);
      } catch {
        // Giữ nguyên số cũ.
      }
    }

    function loadIfVisible() {
      if (document.visibilityState === "visible") void load();
    }

    void load();
    const timer = window.setInterval(loadIfVisible, POLL_INTERVAL_MS);
    window.addEventListener(REFRESH_EVENT, load);
    window.addEventListener("focus", loadIfVisible);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener(REFRESH_EVENT, load);
      window.removeEventListener("focus", loadIfVisible);
    };
  }, [enabled, kind, workspaceId]);

  return enabled ? count : 0;
}
