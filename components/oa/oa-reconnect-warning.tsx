import Link from "next/link";
import { workspacePath } from "@/lib/paths";

/**
 * Cảnh báo khi OA `TOKEN_EXPIRED`/`CONNECTION_ERROR` (guide §6.3, 2026-12-03): vẫn gửi được vì BE tự làm mới
 * token lúc gửi, nhưng nên kết nối lại. Không khóa nút gửi.
 */
export function OaReconnectWarning({ workspaceId }: { workspaceId: string }) {
  return (
    <p className="rounded-xl border border-warning bg-surface-muted/50 px-3 py-2 text-sm text-muted-foreground">
      Zalo OA cần kết nối lại. Bạn vẫn gửi được: hệ thống sẽ tự làm mới kết nối khi gửi.{" "}
      <Link className="font-medium text-primary underline" href={workspacePath(workspaceId, "oa")}>
        Kết nối lại
      </Link>
    </p>
  );
}
