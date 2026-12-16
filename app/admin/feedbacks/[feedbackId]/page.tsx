"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useState, type FormEvent } from "react";
import { PageHeader } from "@/components/app/page-header";
import { PageError, PageLoading } from "@/components/app/page-state";
import { AdminRoleGate } from "@/components/admin/role-gate";
import { FeedbackDetailCard } from "@/components/feedback/feedback-detail-card";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { getAccessToken } from "@/lib/auth";
import { ComviaApiError, comviaFetch } from "@/lib/comviaFetch";
import { FEEDBACK_REPLY_MAX, formatFeedbackTime, type FeedbackItem } from "@/lib/feedback";
import { notifyFeedbackBadgeRefresh } from "@/lib/use-feedback-badge";
import { useComviaQuery } from "@/lib/use-comvia-query";

/** Form trả lời: mount lại theo `key` sau mỗi lần lưu để lấy lại giá trị mới từ server. */
function ReplyForm({ item, onSaved }: { item: FeedbackItem; onSaved: () => void }) {
  const { showToast } = useToast();
  const [reply, setReply] = useState(item.reply ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const replied = item.status === "REPLIED";
  const unchanged = reply.trim() === (item.reply ?? "").trim();
  const canSubmit = reply.trim().length > 0 && !unchanged && !busy;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    const token = getAccessToken();
    if (!token) return;

    setBusy(true);
    setError(null);
    try {
      await comviaFetch<FeedbackItem>(`/admin/feedbacks/${item.id}/reply`, {
        method: "PUT",
        token,
        body: JSON.stringify({ reply: reply.trim() }),
      });
      showToast({ type: "success", message: replied ? "Đã cập nhật câu trả lời." : "Đã gửi câu trả lời." });
      notifyFeedbackBadgeRefresh();
      onSaved();
    } catch (err) {
      setError(err instanceof ComviaApiError ? err.message : "Không lưu được câu trả lời. Vui lòng thử lại.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="space-y-3" onSubmit={(e) => void submit(e)}>
      <Textarea
        id="fb-reply"
        aria-label="Nội dung trả lời"
        rows={8}
        value={reply}
        onChange={(e) => setReply(e.target.value)}
        maxLength={FEEDBACK_REPLY_MAX}
        placeholder="Nhập nội dung trả lời cho Owner…"
        disabled={busy}
      />
      <p className="text-right text-xs text-muted-foreground tabular-nums">
        {reply.length}/{FEEDBACK_REPLY_MAX}
      </p>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <div className="flex justify-end">
        <Button type="submit" disabled={!canSubmit}>
          {busy ? "Đang lưu…" : replied ? "Cập nhật trả lời" : "Gửi trả lời"}
        </Button>
      </div>
    </form>
  );
}

export default function AdminFeedbackDetailPage() {
  const params = useParams();
  const feedbackId = params.feedbackId as string;

  const fetcher = useCallback(
    (token: string) => comviaFetch<FeedbackItem>(`/admin/feedbacks/${feedbackId}`, { token }),
    [feedbackId],
  );

  const { data, loading, error, refetch } = useComviaQuery(Boolean(feedbackId), fetcher);

  if (!feedbackId) return null;

  return (
    <AdminRoleGate>
      {loading && !data ? <PageLoading /> : null}
      {error && !data ? <PageError message={error} onRetry={() => void refetch()} /> : null}
      {data ? (
        <div>
          <PageHeader
            eyebrow="Góp ý"
            title={data.title}
            actions={
              <Button variant="outline" size="sm" asChild>
                <Link href="/admin/feedbacks">Danh sách</Link>
              </Button>
            }
          />

          <FeedbackDetailCard item={data} />

          <Card className="space-y-3">
            <CardTitle>Trả lời</CardTitle>
            {data.status === "REPLIED" ? (
              <p className="text-xs text-muted-foreground">
                Đã trả lời lúc {formatFeedbackTime(data.repliedAt)}. Lưu lại sẽ sửa câu trả lời hiện tại.
              </p>
            ) : null}
            <ReplyForm key={`${data.id}:${data.repliedAt ?? ""}`} item={data} onSaved={() => void refetch()} />
          </Card>
        </div>
      ) : null}
    </AdminRoleGate>
  );
}
