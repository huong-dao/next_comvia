import { Card } from "@/components/ui/card";
import { FeedbackCategoryBadge, FeedbackStatusBadge } from "@/components/feedback/feedback-badges";
import { formatFeedbackTime, type FeedbackItem } from "@/lib/feedback";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs uppercase text-muted-foreground">{label}</p>
      <div className="mt-1 break-words text-sm font-medium text-foreground">{children}</div>
    </div>
  );
}

/** Thông tin + nội dung góp ý (chỉ đọc) — dùng chung cho trang chi tiết của Owner và Admin. */
export function FeedbackDetailCard({ item }: { item: FeedbackItem }) {
  return (
    <Card className="mb-6 space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Danh mục">
          <FeedbackCategoryBadge category={item.category} />
        </Field>
        <Field label="Trạng thái">
          <FeedbackStatusBadge status={item.status} />
        </Field>
        <Field label="Nguồn">{item.source || "—"}</Field>
        <Field label="Thời gian góp ý">{formatFeedbackTime(item.createdAt)}</Field>
        {item.author ? (
          <Field label="Người góp ý">
            {item.author.fullName || "—"}
            {item.author.email ? <span className="block font-normal text-muted-foreground">{item.author.email}</span> : null}
          </Field>
        ) : null}
      </div>

      <div className="border-t border-border/60 pt-4">
        <p className="text-xs uppercase text-muted-foreground">Nội dung góp ý</p>
        <p className="mt-2 whitespace-pre-wrap break-words text-sm text-foreground">{item.content}</p>
      </div>
    </Card>
  );
}
