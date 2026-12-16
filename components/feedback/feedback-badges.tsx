import { StatusBadge } from "@/components/ui/status-badge";
import { FEEDBACK_STATUS_LABELS, feedbackCategoryLabel, type FeedbackStatus } from "@/lib/feedback";

export function FeedbackStatusBadge({ status }: { status: FeedbackStatus }) {
  return (
    <StatusBadge tone={status === "REPLIED" ? "active" : "pending"}>
      {FEEDBACK_STATUS_LABELS[status] ?? status}
    </StatusBadge>
  );
}

export function FeedbackCategoryBadge({ category }: { category: string }) {
  return <StatusBadge tone="neutral">{feedbackCategoryLabel(category)}</StatusBadge>;
}
