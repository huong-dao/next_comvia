type PriceLike = number | string | null | undefined;

export type TemplateSendPriceInput = {
  /** `unitPricePerMessage` của mẫu; `null` = dùng giá mặc định hệ thống. */
  templatePrice?: PriceLike;
  /** `defaultMessageUnitPrice` từ `GET /admin/config/message-pricing`. */
  defaultPrice?: PriceLike;
  /** `undefined` = response không kèm CTA (không đủ dữ kiện để tính). */
  ctaButtons?: { unitPrice?: PriceLike; defaultUnitPrice?: PriceLike }[] | null;
};

export type TemplateSendPrice = { total: number; base: number; cta: number };

function toPrice(v: PriceLike): number | null {
  if (v == null || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/**
 * Giá gửi một tin theo mẫu = giá mẫu (hoặc giá mặc định hệ thống) + tổng giá các nút CTA
 * (mỗi nút: `unitPrice` do admin ghi đè, không có thì `defaultUnitPrice` snapshot).
 * Trả `null` khi thiếu dữ kiện để tính đúng — tránh hiển thị thấp hơn giá thật.
 */
export function computeTemplateSendPrice(input: TemplateSendPriceInput): TemplateSendPrice | null {
  const base = toPrice(input.templatePrice) ?? toPrice(input.defaultPrice);
  if (base == null || !Array.isArray(input.ctaButtons)) return null;
  const cta = input.ctaButtons.reduce((sum, b) => sum + (toPrice(b.unitPrice) ?? toPrice(b.defaultUnitPrice) ?? 0), 0);
  return { total: base + cta, base, cta };
}
