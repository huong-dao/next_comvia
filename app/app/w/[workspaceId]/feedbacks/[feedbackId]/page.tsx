"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect } from "react";
import { PageHeader } from "@/components/app/page-header";
import { PageError, PageForbidden, PageLoading } from "@/components/app/page-state";
import { FeedbackDetailCard } from "@/components/feedback/feedback-detail-card";
import { isWorkspaceOwner, useWorkspaceContext } from "@/components/workspace/workspace-gate";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { comviaFetch } from "@/lib/comviaFetch";
import { formatFeedbackTime, type FeedbackItem } from "@/lib/feedback";
import { workspacePath } from "@/lib/paths";
import { workspaceHeader } from "@/lib/subscription";
import { notifyFeedbackBadgeRefresh } from "@/lib/use-feedback-badge";
import { useComviaQuery } from "@/lib/use-comvia-query";

export default function FeedbackDetailPage() {
  const params = useParams();
  const workspaceId = params.workspaceId as string;
  const feedbackId = params.feedbackId as string;
  const { role } = useWorkspaceContext();
  const owner = isWorkspaceOwner(role);

  const fetcher = useCallback(
    (token: string) =>
      comviaFetch<FeedbackItem>(`/feedbacks/${feedbackId}`, { token, headers: workspaceHeader(workspaceId) }),
    [feedbackId, workspaceId],
  );

  const { data, loading, error, refetch } = useComviaQuery(Boolean(workspaceId && feedbackId) && owner, fetcher);

  const listHref = workspacePath(workspaceId, "feedbacks");

  // BE tự đánh dấu đã đọc khi mở chi tiết → làm mới số trên menu.
  const loadedId = data?.id;
  useEffect(() => {
    if (loadedId) notifyFeedbackBadgeRefresh();
  }, [loadedId]);

  if (!owner) {
    return <PageForbidden message="Chỉ Owner được gửi và xem góp ý." backHref={workspacePath(workspaceId, "dashboard")} />;
  }
  if (loading && !data) return <PageLoading />;
  if (error && !data) return <PageError message={error} onRetry={() => void refetch()} />;
  if (!data) return null;

  return (
    <div>
      <PageHeader
        eyebrow="Góp ý"
        title={data.title}
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link href={listHref}>Danh sách</Link>
          </Button>
        }
      />

      <FeedbackDetailCard item={data} />

      <Card className="space-y-3">
        <CardTitle>Trả lời từ Comvia</CardTitle>
        {data.reply ? (
          <>
            <p className="whitespace-pre-wrap break-words text-sm text-foreground">{data.reply}</p>
            <p className="text-xs text-muted-foreground">Trả lời lúc {formatFeedbackTime(data.repliedAt)}</p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Góp ý của bạn chưa có trả lời. Vui lòng quay lại sau.</p>
        )}
      </Card>
    </div>
  );
}
