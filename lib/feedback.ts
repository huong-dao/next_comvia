/** Góp ý (FEEDBACK-01) — kiểu dữ liệu & nhãn dùng chung cho Owner (`/feedbacks*`) và Admin (`/admin/feedbacks*`). */

export type FeedbackCategory = "COMVIA" | "FIRMOPS";
export type FeedbackStatus = "PENDING" | "REPLIED";

export type FeedbackItem = {
  id: string;
  category: FeedbackCategory;
  title: string;
  content: string;
  /** Text snapshot lúc tạo: COMVIA = "Workspace … · Owner …", FIRMOPS = website client gửi. */
  source: string;
  status: FeedbackStatus;
  reply: string | null;
  repliedAt: string | null;
  createdAt: string;
  /** Chỉ có ở API Owner: đã có trả lời mà Owner chưa đọc bản mới nhất. */
  isUnread?: boolean;
  /** Chỉ có ở API Admin. */
  workspaceId?: string;
  repliedById?: string | null;
  author?: { id: string; fullName?: string | null; email?: string | null };
};

export type FeedbackListResponse = {
  data: FeedbackItem[];
  meta: { page: number; limit: number; total: number; totalPages: number };
};

export const FEEDBACK_PAGE_SIZE = 20;
export const FEEDBACK_TITLE_MAX = 200;
export const FEEDBACK_CONTENT_MAX = 5000;
export const FEEDBACK_REPLY_MAX = 5000;
export const FEEDBACK_WEBSITE_MAX = 255;

export const FEEDBACK_CATEGORY_LABELS: Record<FeedbackCategory, string> = {
  COMVIA: "Comvia",
  FIRMOPS: "Comvia FirmOps",
};

export const FEEDBACK_STATUS_LABELS: Record<FeedbackStatus, string> = {
  PENDING: "Chưa trả lời",
  REPLIED: "Đã trả lời",
};

export function feedbackCategoryLabel(category: string | undefined) {
  return FEEDBACK_CATEGORY_LABELS[category as FeedbackCategory] ?? category ?? "—";
}

export function formatFeedbackTime(iso: string | null | undefined) {
  return iso ? new Date(iso).toLocaleString("vi-VN") : "—";
}

/** Gom filter thành query string; bỏ qua giá trị rỗng. */
export function buildFeedbackQuery(params: {
  page: number;
  category?: string;
  status?: string;
  keyword?: string;
}) {
  const p = new URLSearchParams();
  p.set("page", String(params.page));
  p.set("limit", String(FEEDBACK_PAGE_SIZE));
  if (params.category) p.set("category", params.category);
  if (params.status) p.set("status", params.status);
  const keyword = params.keyword?.trim();
  if (keyword) p.set("keyword", keyword);
  return p.toString();
}
