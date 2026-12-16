"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { HiMiniPlus, HiOutlineAdjustmentsHorizontal, HiOutlineMagnifyingGlass } from "react-icons/hi2";
import { PageHeader } from "@/components/app/page-header";
import { PageError, PageForbidden, PageLoading } from "@/components/app/page-state";
import { FeedbackCategoryBadge, FeedbackStatusBadge } from "@/components/feedback/feedback-badges";
import { isWorkspaceOwner, useWorkspaceContext } from "@/components/workspace/workspace-gate";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { SimpleTable } from "@/components/ui/simple-table";
import { TablePagination } from "@/components/ui/table-pagination";
import { comviaFetch } from "@/lib/comviaFetch";
import {
  FEEDBACK_CATEGORY_LABELS,
  FEEDBACK_PAGE_SIZE,
  FEEDBACK_STATUS_LABELS,
  buildFeedbackQuery,
  formatFeedbackTime,
  type FeedbackListResponse,
} from "@/lib/feedback";
import { workspacePath } from "@/lib/paths";
import { workspaceHeader } from "@/lib/subscription";
import { useComviaQuery } from "@/lib/use-comvia-query";

type Filters = { category: string; status: string; keyword: string };
const EMPTY_FILTERS: Filters = { category: "", status: "", keyword: "" };

export default function FeedbacksPage() {
  const params = useParams();
  const workspaceId = params.workspaceId as string;
  const { role } = useWorkspaceContext();
  const owner = isWorkspaceOwner(role);

  const [page, setPage] = useState(1);
  const [applied, setApplied] = useState<Filters>(EMPTY_FILTERS);
  const [draft, setDraft] = useState<Filters>(EMPTY_FILTERS);

  const qs = useMemo(() => buildFeedbackQuery({ page, ...applied }), [page, applied]);

  const fetcher = useCallback(
    (token: string) =>
      comviaFetch<FeedbackListResponse>(`/feedbacks?${qs}`, { token, headers: workspaceHeader(workspaceId) }),
    [qs, workspaceId],
  );

  const { data, loading, error, refetch } = useComviaQuery(Boolean(workspaceId) && owner, fetcher);

  if (!owner) {
    return <PageForbidden message="Chỉ Owner được gửi và xem góp ý." backHref={workspacePath(workspaceId, "dashboard")} />;
  }
  if (loading && !data) return <PageLoading />;
  if (error && !data) return <PageError message={error} onRetry={() => void refetch()} />;

  const rows = data?.data ?? [];
  const meta = data?.meta;

  function applyFilters() {
    setApplied({ ...draft });
    setPage(1);
  }

  return (
    <div>
      <PageHeader
        eyebrow="Hỗ trợ"
        title="Góp ý"
        actions={
          <Button icon={<HiMiniPlus className="size-4" />} asChild>
            <Link href={workspacePath(workspaceId, "feedbacks", "new")}>Tạo góp ý mới</Link>
          </Button>
        }
      />

      <Card className="mb-6 space-y-4">
        <div className="flex items-center gap-2">
          <HiOutlineAdjustmentsHorizontal className="size-5 text-secondary" />
          <p className="text-sm font-semibold text-foreground">Bộ lọc</p>
        </div>
        <form
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
          onSubmit={(e) => {
            e.preventDefault();
            applyFilters();
          }}
        >
          <div>
            <label className="mb-1 block text-xs text-muted-foreground" htmlFor="fb-filter-category">
              Danh mục
            </label>
            <Select
              id="fb-filter-category"
              value={draft.category}
              onChange={(e) => setDraft((d) => ({ ...d, category: e.target.value }))}
            >
              <option value="">Tất cả</option>
              {Object.entries(FEEDBACK_CATEGORY_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-xs text-muted-foreground" htmlFor="fb-filter-status">
              Trạng thái
            </label>
            <Select
              id="fb-filter-status"
              value={draft.status}
              onChange={(e) => setDraft((d) => ({ ...d, status: e.target.value }))}
            >
              <option value="">Tất cả</option>
              {Object.entries(FEEDBACK_STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-xs text-muted-foreground" htmlFor="fb-filter-keyword">
              Từ khóa
            </label>
            <Input
              id="fb-filter-keyword"
              value={draft.keyword}
              onChange={(e) => setDraft((d) => ({ ...d, keyword: e.target.value }))}
              placeholder="Tiêu đề hoặc nội dung"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-muted-foreground">&ensp;</label>
            <Button type="submit" variant="outline" size="sm" icon={<HiOutlineMagnifyingGlass className="size-4" />}>
              Áp dụng
            </Button>
          </div>
        </form>
      </Card>

      <SimpleTable
        rows={rows}
        getRowKey={(r) => r.id}
        emptyMessage="Chưa có góp ý nào."
        columns={[
          {
            key: "title",
            header: "Tiêu đề",
            cell: (r) => (
              <span className="inline-flex items-center gap-2">
                {r.isUnread ? (
                  <span className="size-2 shrink-0 rounded-full bg-danger" role="img" aria-label="Có trả lời chưa đọc" />
                ) : null}
                <Link
                  className={r.isUnread ? "font-bold text-primary hover:underline" : "font-medium text-primary hover:underline"}
                  href={workspacePath(workspaceId, "feedbacks", r.id)}
                >
                  {r.title}
                </Link>
              </span>
            ),
          },
          { key: "cat", header: "Danh mục", cell: (r) => <FeedbackCategoryBadge category={r.category} /> },
          { key: "st", header: "Trạng thái", cell: (r) => <FeedbackStatusBadge status={r.status} /> },
          { key: "cr", header: "Gửi lúc", cell: (r) => formatFeedbackTime(r.createdAt) },
          { key: "rp", header: "Trả lời lúc", cell: (r) => formatFeedbackTime(r.repliedAt) },
        ]}
      />
      <TablePagination
        page={page}
        totalPages={meta?.totalPages ?? 0}
        total={meta?.total ?? 0}
        pageSize={meta?.limit ?? FEEDBACK_PAGE_SIZE}
        onPageChange={setPage}
        unitLabel="góp ý"
        ariaLabel="Phân trang danh sách góp ý"
      />
    </div>
  );
}
