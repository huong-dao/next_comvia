import { comviaFetch } from "@/lib/comviaFetch";

export type OaGuardResult = { ok: true; status: string; oaName?: string } | { ok: false; status: string; message: string };

const OA_MESSAGES: Record<string, string> = {
  NOT_CONNECTED: "Workspace chưa kết nối Zalo OA.",
  DISCONNECTED: "Zalo OA đã bị ngắt kết nối.",
  TOKEN_EXPIRED: "Phiên kết nối Zalo OA đã hết hạn.",
  RECONNECT_REQUIRED: "Zalo OA cần được kết nối lại.",
  CONNECTION_ERROR: "Kết nối Zalo OA đang gặp lỗi.",
  UNKNOWN: "Không kiểm tra được trạng thái Zalo OA.",
};

/**
 * Trạng thái OA vẫn cho gửi/chạy/tiếp tục (guide §6.3, 2026-12-03): BE tự dùng refresh token lấy token mới
 * khi gửi. `TOKEN_EXPIRED`/`CONNECTION_ERROR` chỉ hiện cảnh báo + nút "Kết nối lại", không khóa nút gửi.
 */
const SENDABLE_STATUSES = new Set(["CONNECTED", "TOKEN_EXPIRED", "CONNECTION_ERROR"]);

export function isOaSendable(status?: string | null): boolean {
  return SENDABLE_STATUSES.has((status ?? "").toUpperCase());
}

/** Gửi được nhưng nên kết nối lại: hiện cảnh báo, không khóa. */
export function oaNeedsReconnectWarning(status?: string | null): boolean {
  const s = (status ?? "").toUpperCase();
  return s === "TOKEN_EXPIRED" || s === "CONNECTION_ERROR";
}

/** Thông báo tiếng Việt cho trạng thái OA không dùng được để gửi tin. */
export function oaBlockedMessage(status?: string): string {
  const key = (status ?? "").toUpperCase();
  const reason = OA_MESSAGES[key] ?? OA_MESSAGES.UNKNOWN;
  return `${reason} Vui lòng vào mục Zalo OA để kết nối lại trước khi gửi tin. Hệ thống chưa gửi tin và chưa trừ tiền.`;
}

/**
 * Gọi lại `GET /oa/status` ngay trước khi gửi/gửi lại. Chỉ `NOT_CONNECTED`/`RECONNECT_REQUIRED`/`DISCONNECTED`
 * bị chặn; lỗi mạng hoặc trạng thái lạ cũng coi là không gửi được (an toàn hơn là trừ tiền rồi gửi hỏng).
 */
export async function ensureOaSendable(workspaceId: string, token: string): Promise<OaGuardResult> {
  try {
    const res = await comviaFetch<{ status?: string; oaName?: string }>(`/workspaces/${workspaceId}/oa/status`, {
      token,
    });
    const status = (res?.status ?? "UNKNOWN").toUpperCase();
    if (isOaSendable(status)) return { ok: true, status, oaName: res?.oaName ?? undefined };
    return { ok: false, status, message: oaBlockedMessage(status) };
  } catch {
    return { ok: false, status: "UNKNOWN", message: oaBlockedMessage("UNKNOWN") };
  }
}
