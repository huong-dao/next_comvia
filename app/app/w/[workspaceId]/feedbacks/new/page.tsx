"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { PageHeader } from "@/components/app/page-header";
import { PageForbidden } from "@/components/app/page-state";
import { isWorkspaceOwner, useWorkspaceContext } from "@/components/workspace/workspace-gate";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { getAccessToken } from "@/lib/auth";
import { ComviaApiError, comviaFetch } from "@/lib/comviaFetch";
import {
  FEEDBACK_CATEGORY_LABELS,
  FEEDBACK_CONTENT_MAX,
  FEEDBACK_TITLE_MAX,
  FEEDBACK_WEBSITE_MAX,
  type FeedbackCategory,
  type FeedbackItem,
} from "@/lib/feedback";
import { workspacePath } from "@/lib/paths";
import { workspaceHeader } from "@/lib/subscription";

export default function NewFeedbackPage() {
  const params = useParams();
  const router = useRouter();
  const workspaceId = params.workspaceId as string;
  const { role } = useWorkspaceContext();
  const owner = isWorkspaceOwner(role);
  const { showToast } = useToast();

  const [category, setCategory] = useState<FeedbackCategory>("COMVIA");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const listHref = workspacePath(workspaceId, "feedbacks");

  if (!owner) {
    return <PageForbidden message="Chỉ Owner được gửi và xem góp ý." backHref={workspacePath(workspaceId, "dashboard")} />;
  }

  const isFirmOps = category === "FIRMOPS";
  const canSubmit =
    title.trim().length > 0 && content.trim().length > 0 && (!isFirmOps || website.trim().length > 0) && !busy;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    const token = getAccessToken();
    if (!token) return;

    setBusy(true);
    setError(null);
    try {
      const created = await comviaFetch<FeedbackItem>("/feedbacks", {
        method: "POST",
        token,
        headers: workspaceHeader(workspaceId),
        body: JSON.stringify({
          category,
          title: title.trim(),
          content: content.trim(),
          // BE bỏ qua `website` khi COMVIA; chỉ gửi khi FIRMOPS để tránh gửi dữ liệu thừa.
          ...(isFirmOps ? { website: website.trim() } : {}),
        }),
      });
      showToast({ type: "success", message: "Đã gửi góp ý." });
      router.replace(created?.id ? workspacePath(workspaceId, "feedbacks", created.id) : listHref);
    } catch (err) {
      setError(err instanceof ComviaApiError ? err.message : "Không gửi được góp ý. Vui lòng thử lại.");
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Góp ý"
        title="Tạo góp ý mới"
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link href={listHref}>Danh sách</Link>
          </Button>
        }
      />

      <Card className="max-w-3xl">
        <form className="space-y-5" onSubmit={(e) => void submit(e)}>
          <p className="rounded-xl border border-amber-400/60 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
            Nội dung góp ý chỉ nhập một lần khi tạo, sau khi gửi không thể sửa hoặc xóa.
          </p>

          <div>
            <label className="mb-1 block text-xs text-muted-foreground" htmlFor="fb-category">
              Danh mục
            </label>
            <Select
              id="fb-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as FeedbackCategory)}
              disabled={busy}
            >
              {Object.entries(FEEDBACK_CATEGORY_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </div>

          {isFirmOps ? (
            <div>
              <label className="mb-1 block text-xs text-muted-foreground" htmlFor="fb-website">
                Website <span className="text-danger">*</span>
              </label>
              <Input
                id="fb-website"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="Website bạn đang dùng Comvia FirmOps"
                maxLength={FEEDBACK_WEBSITE_MAX}
                disabled={busy}
              />
            </div>
          ) : null}

          <div>
            <label className="mb-1 block text-xs text-muted-foreground" htmlFor="fb-title">
              Tiêu đề <span className="text-danger">*</span>
            </label>
            <Input
              id="fb-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={FEEDBACK_TITLE_MAX}
              disabled={busy}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-muted-foreground" htmlFor="fb-content">
              Nội dung <span className="text-danger">*</span>
            </label>
            <Textarea
              id="fb-content"
              rows={8}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              maxLength={FEEDBACK_CONTENT_MAX}
              disabled={busy}
            />
            <p className="mt-1 text-right text-xs text-muted-foreground tabular-nums">
              {content.length}/{FEEDBACK_CONTENT_MAX}
            </p>
          </div>

          {error ? <p className="text-sm text-danger">{error}</p> : null}

          <div className="flex justify-end gap-3">
            <Button variant="ghost" asChild>
              <Link href={listHref}>Hủy</Link>
            </Button>
            <Button type="submit" disabled={!canSubmit}>
              {busy ? "Đang gửi…" : "Gửi góp ý"}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
