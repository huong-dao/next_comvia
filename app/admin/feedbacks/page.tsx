"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { HiOutlineAdjustmentsHorizontal, HiOutlineMagnifyingGlass } from "react-icons/hi2";
import { PageHeader } from "@/components/app/page-header";
import { PageError, PageLoading } from "@/components/app/page-state";
import { AdminRoleGate } from "@/components/admin/role-gate";
import { FeedbackCategoryBadge, FeedbackStatusBadge } from "@/components/feedback/feedback-badges";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { SimpleTable } from "@/components/ui/simple-table";
import { TablePagination } from "@/components/ui/table-pagination";
import { cn } from "@/lib/cn";
import { comviaFetch } from "@/lib/comviaFetch";
import {
  FEEDBACK_CATEGORY_LABELS,
  FEEDBACK_PAGE_SIZE,
  FEEDBACK_STATUS_LABELS,
  buildFeedbackQuery,
  formatFeedbackTime,
  type FeedbackCategory,
  type FeedbackItem,
  type FeedbackListResponse,
} from "@/lib/feedback";
import { useComviaQuery } from "@/lib/use-comvia-query";

/** `""` = không lọc danh mục (tab "Tất cả"). */
type CategoryTab = FeedbackCategory | "";

const TABS: Array<[CategoryTab, string]> = [
  ["", "Tất cả"],
  ...(Object.entries(FEEDBACK_CATEGORY_LABELS) as Array<[FeedbackCategory, string]>),
];

export default function AdminFeedbacksPage() {
  const [category, setCategory] = useState<CategoryTab>("");
  const [page, setPage] = useState(1);
  const [appliedStatus, setAppliedStatus] = useState("");
  const [appliedKeyword, setAppliedKeyword] = useState("");
  const [draftStatus, setDraftStatus] = useState("");
  const [draftKeyword, setDraftKeyword] = useState("");

  const qs = useMemo(
    () => buildFeedbackQuery({ page, category, status: appliedStatus, keyword: appliedKeyword }),
    [page, category, appliedStatus, appliedKeyword],
  );

  const fetcher = useCallback(
    (token: string) => comviaFetch<FeedbackListResponse>(`/admin/feedbacks?${qs}`, { token }),
    [qs],
  );

  const { data, loading, error, refetch } = useComviaQuery(true, fetcher);
  const rows = data?.data ?? [];
  const meta = data?.meta;

  function applyFilters() {
    setAppliedStatus(draftStatus);
    setAppliedKeyword(draftKeyword);
    setPage(1);
  }

  function changeCategory(next: CategoryTab) {
    if (next === category) return;
    setCategory(next);
    setPage(1);
  }

  return (
    <AdminRoleGate>
      <PageHeader eyebrow="Hỗ trợ" title="Góp ý" />

      <div role="tablist" aria-label="Danh mục góp ý" className="mb-4 flex gap-2">
        {TABS.map(([value, label]) => (
          <button
            key={value || "ALL"}
            type="button"
            role="tab"
            aria-selected={category === value}
            onClick={() => changeCategory(value)}
            className={cn(
              "rounded-xl border px-4 py-2 text-sm font-semibold transition",
              category === value
                ? "border-primary bg-primary/10 text-primary"
                : "border-border text-muted-foreground hover:bg-surface-muted hover:text-foreground",
            )}
          >
            {label}
          </button>
        ))}
      </div>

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
            <label className="mb-1 block text-xs text-muted-foreground" htmlFor="adm-fb-status">
              Trạng thái
            </label>
            <Select id="adm-fb-status" value={draftStatus} onChange={(e) => setDraftStatus(e.target.value)}>
              <option value="">Tất cả</option>
              {Object.entries(FEEDBACK_STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs text-muted-foreground" htmlFor="adm-fb-keyword">
              Từ khóa
            </label>
            <Input
              id="adm-fb-keyword"
              value={draftKeyword}
              onChange={(e) => setDraftKeyword(e.target.value)}
              placeholder="Tiêu đề, nội dung hoặc nguồn"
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

      {loading && !data ? <PageLoading /> : null}
      {error && !data ? <PageError message={error} onRetry={() => void refetch()} /> : null}
      {data ? (
        <>
          <SimpleTable
            rows={rows}
            getRowKey={(r) => r.id}
            emptyMessage="Chưa có góp ý nào."
            columns={[
              {
                key: "title",
                header: "Tiêu đề",
                cell: (r) => (
                  <Link className="font-medium text-primary hover:underline" href={`/admin/feedbacks/${r.id}`}>
                    {r.title}
                  </Link>
                ),
              },
              // Tab "Tất cả" trộn cả hai danh mục nên cần cột để phân biệt.
              ...(category === ""
                ? [{ key: "cat", header: "Danh mục", cell: (r: FeedbackItem) => <FeedbackCategoryBadge category={r.category} /> }]
                : []),
              {
                key: "content",
                header: "Nội dung",
                className: "max-w-xs",
                cell: (r) => (
                  <span className="line-clamp-2 whitespace-pre-wrap break-words text-muted-foreground" title={r.content}>
                    {r.content}
                  </span>
                ),
              },
              {
                key: "source",
                header: "Nguồn",
                className: "max-w-xs",
                cell: (r) => <span className="line-clamp-2 break-words">{r.source || "—"}</span>,
              },
              { key: "cr", header: "Thời gian", cell: (r) => formatFeedbackTime(r.createdAt) },
              { key: "st", header: "Trạng thái", cell: (r) => <FeedbackStatusBadge status={r.status} /> },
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
        </>
      ) : null}
    </AdminRoleGate>
  );
}
