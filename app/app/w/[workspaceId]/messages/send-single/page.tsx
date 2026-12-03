"use client";

import { useParams } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { PageHeader } from "@/components/app/page-header";
import { PageError, PageLoading } from "@/components/app/page-state";
import { useAlertModal } from "@/components/ui/alert-modal";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { SearchableSelect, type SearchableSelectOption } from "@/components/ui/searchable-select";
import { SubscriptionBlockedNotice } from "@/components/subscription/subscription-blocked-notice";
import { useCanSend } from "@/components/subscription/subscription-provider";
import { TemplatePreview, type TemplateMessageType } from "@/components/template/preview/template-preview";
import { isWorkspaceOwner, useWorkspaceContext } from "@/components/workspace/workspace-gate";
import { ComviaApiError, comviaFetch, resolvePublicAssetUrl } from "@/lib/comviaFetch";
import { OaReconnectWarning } from "@/components/oa/oa-reconnect-warning";
import { ensureOaSendable, oaNeedsReconnectWarning } from "@/lib/oa-guard";
import { isSubscriptionBlockedError } from "@/lib/subscription";
import { getAccessToken } from "@/lib/auth";
import { type TemplateCtaButton } from "@/lib/template-cta";
import { useComviaQuery } from "@/lib/use-comvia-query";
import { HiOutlinePaperAirplane } from "react-icons/hi2";

type TemplateRow = {
  id: string;
  type?: string;
  name?: string;
  code?: string;
  title?: string | null;
  content?: string | null;
  content2?: string | null;
  secondaryContent?: string | null;
  secondaryContent2?: string | null;
  status?: string;
  otpExpiryMinutes?: number | null;
  placeholdersJson?: Record<string, string>;
  placeholder_labels?: Record<string, string> | null;
  placeholderOrder?: string[] | null;
  ctaButtons?: TemplateCtaButton[];
};
type OaStatus = { status?: string };
type OaPreviewAsset = { logoLightUrl?: string | null };
type WalletBalance = { balance?: string };

const PHONE_PATTERN = /^84\d{8,10}$/;

/** Chỉ giữ chữ số; số bắt đầu bằng 0 được đổi thành mã quốc gia 84. */
function normalizePhoneInput(value: string) {
  const digits = value.replace(/\D/g, "");
  return digits.startsWith("0") ? `84${digits.slice(1)}` : digits;
}

function fieldKeysOf(template?: TemplateRow): string[] {
  if (!template) return [];
  const keys = Object.keys(template.placeholdersJson ?? {});
  if (template.type?.toUpperCase() === "OTP") return Array.from(new Set([...keys, "otp", "phut"]));
  return keys;
}

function initialValuesOf(template?: TemplateRow): Record<string, string> {
  const values: Record<string, string> = {};
  for (const key of fieldKeysOf(template)) values[key] = "";
  if (template?.type?.toUpperCase() === "OTP" && template.otpExpiryMinutes != null) {
    values.phut = String(template.otpExpiryMinutes);
  }
  return values;
}

function toPreviewType(type?: string): TemplateMessageType {
  if (type?.toUpperCase() === "TEXT") return "van_ban";
  if (type?.toUpperCase() === "OTP") return "otp";
  return "bang";
}

export default function SendSinglePage() {
  const params = useParams();
  const workspaceId = params.workspaceId as string;

  const bundleFetcher = useCallback(
    async (token: string) => {
      const [templates, oa, wallet] = await Promise.all([
        comviaFetch<TemplateRow[]>(`/workspaces/${workspaceId}/templates`, { token }),
        comviaFetch<OaStatus>(`/workspaces/${workspaceId}/oa/status`, { token }),
        comviaFetch<WalletBalance>(`/workspaces/${workspaceId}/wallet/balance`, { token }),
      ]);
      return {
        templates: Array.isArray(templates) ? templates : [],
        oa,
        wallet,
      };
    },
    [workspaceId],
  );

  const { data, loading, error, refetch } = useComviaQuery(Boolean(workspaceId), bundleFetcher);
  const { showAlert } = useAlertModal();
  const { role } = useWorkspaceContext();
  const owner = isWorkspaceOwner(role);
  /** `false` khi `/current` báo chưa có gói/hết hạn → khóa nút gửi; vẫn xử lý lỗi từ server (gói có thể hết giữa chừng). */
  const canSend = useCanSend();
  const [subscriptionBlock, setSubscriptionBlock] = useState<string | null>(null);

  const oaPreviewFetcher = useCallback(
    async (token: string): Promise<OaPreviewAsset | null> => {
      try {
        return await comviaFetch<OaPreviewAsset>(`/workspaces/${workspaceId}/oa`, { token });
      } catch (fetchError) {
        if (fetchError instanceof ComviaApiError && fetchError.statusCode === 404) return null;
        throw fetchError;
      }
    },
    [workspaceId],
  );
  const { data: oa } = useComviaQuery(Boolean(workspaceId), oaPreviewFetcher);

  const approved = useMemo(
    () => (data?.templates ?? []).filter((t) => (t.status ?? "").toUpperCase() === "APPROVED"),
    [data?.templates],
  );

  /** Tìm được theo tên lẫn mã mẫu tin, gõ không dấu vẫn khớp (xem SearchableSelect). */
  const templateOptions = useMemo<SearchableSelectOption[]>(
    () =>
      approved.map((t) => ({
        value: t.id,
        label: t.name ? (t.code ? `${t.name} (${t.code})` : t.name) : (t.code ?? t.id),
      })),
    [approved],
  );

  const [templateId, setTemplateId] = useState("");
  const [phone, setPhone] = useState("");
  const [values, setValues] = useState<Record<string, string>>({});
  const [jsonText, setJsonText] = useState("{}");
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const selected = approved.find((t) => t.id === templateId);
  const fieldKeys = fieldKeysOf(selected);
  // Form luôn cần một nhãn để hiển thị nên lấy tạm slug khi mẫu tin chưa đặt nhãn.
  const labelOf = (key: string) => selected?.placeholder_labels?.[key]?.trim() || key;
  // Preview thì KHÔNG được fallback về slug: biến không có nhãn chỉ dùng trong nội dung,
  // không phải một dòng của bảng (giống trang chi tiết mẫu tin bên admin).
  const previewLabels = Object.fromEntries(
    Object.entries(selected?.placeholder_labels ?? {})
      .filter(([, label]) => label?.trim())
      .map(([slug, label]) => [slug, label.trim()]),
  );

  if (loading) return <PageLoading />;
  if (error && !data) return <PageError message={error} onRetry={() => void refetch()} />;

  function chooseTemplate(id: string) {
    const next = initialValuesOf(approved.find((t) => t.id === id));
    setTemplateId(id);
    setValues(next);
    setJsonText(JSON.stringify(next, null, 2));
    setJsonError(null);
  }

  function updateValue(key: string, value: string) {
    const next = { ...values, [key]: value };
    setValues(next);
    setJsonText(JSON.stringify(next, null, 2));
    setJsonError(null);
  }

  function updateJson(text: string) {
    setJsonText(text);
    try {
      const parsed: unknown = JSON.parse(text || "{}");
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("not an object");
      setValues(Object.fromEntries(Object.entries(parsed).map(([k, v]) => [k, String(v)])));
      setJsonError(null);
    } catch {
      setJsonError('JSON không hợp lệ — phải có dạng { "tên_biến": "giá trị" }.');
    }
  }

  async function send() {
    const token = getAccessToken();
    if (!token) return;
    if (!templateId) {
      showAlert({ type: "error", message: "Chọn mẫu tin nhắn." });
      return;
    }
    const phoneNumber = phone.replace(/\s/g, "");
    if (!PHONE_PATTERN.test(phoneNumber)) {
      showAlert({
        type: "error",
        message: "Số điện thoại phải bắt đầu bằng 84, gồm 10–12 chữ số (ví dụ 84901234567).",
      });
      return;
    }
    if (jsonError) {
      showAlert({ type: "error", message: jsonError });
      return;
    }
    const missing = fieldKeys.filter((key) => !(values[key] ?? "").trim());
    if (missing.length) {
      showAlert({ type: "error", message: `Chưa nhập: ${missing.map(labelOf).join(", ")}.` });
      return;
    }
    const payload = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v.trim()]));
    setSending(true);
    setSubscriptionBlock(null);
    try {
      const oaGuard = await ensureOaSendable(workspaceId, token);
      if (!oaGuard.ok) {
        showAlert({ type: "error", message: oaGuard.message });
        return;
      }
      const res = await comviaFetch<{ status?: string; providerMessageId?: string; messageLogId?: string }>(
        `/workspaces/${workspaceId}/messages/send-single`,
        {
          method: "POST",
          token,
          body: JSON.stringify({
            templateId,
            phoneNumber,
            data: payload,
          }),
        },
      );
      showAlert({
        type: "success",
        message: `Trạng thái: ${res.status ?? "OK"} — providerMessageId: ${res.providerMessageId ?? "—"}`,
      });
      setTemplateId("");
      setPhone("");
      setValues({});
      setJsonText("{}");
      setJsonError(null);
    } catch (e) {
      if (isSubscriptionBlockedError(e)) {
        // SUBSCRIPTION_REQUIRED/EXPIRED: không trừ ví — hiện `message` + nút tới trang gói.
        setSubscriptionBlock((e as ComviaApiError).message);
      } else {
        // BE (2026-11-23) ghi MessageLog FAILED cho mọi lỗi gửi, trừ khi `templateId` không tồn tại → `messageLogId` có thể thiếu.
        const base = e instanceof ComviaApiError ? e.message : "Gửi thất bại.";
        const hasLog = e instanceof ComviaApiError && Boolean(e.body?.messageLogId);
        showAlert({
          type: "error",
          message: hasLog ? `${base} Xem lại tin này ở mục Nhật ký gửi tin.` : base,
        });
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <div>
      <PageHeader
        // eyebrow="Messaging"
        title="Gửi tin"
        description="Chỉ được sử dụng các mẫu tin đã được duyệt."
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="space-y-4">
          <div>
            <label
              className="mb-2 block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
              htmlFor="send-single-template"
            >
              Mẫu tin nhắn
            </label>
            <SearchableSelect
              id="send-single-template"
              aria-label="Mẫu tin nhắn (đã duyệt)"
              options={templateOptions}
              value={templateId}
              onValueChange={chooseTemplate}
              placeholder="— Chọn —"
              emptyText={approved.length === 0 ? "Chưa có mẫu tin nào được duyệt." : "Không tìm thấy mẫu tin phù hợp."}
              matchValue={false}
            />
          </div>
          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Số điện thoại nhận
            </label>
            <Input
              value={phone}
              onChange={(e) => setPhone(normalizePhoneInput(e.target.value))}
              placeholder="84901234567"
              inputMode="numeric"
            />
          </div>
          {selected ? (
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Nội dung biến</p>
              {fieldKeys.length ? (
                fieldKeys.map((key) => (
                  <div key={key}>
                    <label className="mb-2 block text-sm text-foreground">{labelOf(key)}</label>
                    <Input
                      value={values[key] ?? ""}
                      onChange={(e) => updateValue(key, e.target.value)}
                      placeholder={selected.placeholdersJson?.[key] ? `VD: ${selected.placeholdersJson[key]}` : ""}
                    />
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">Mẫu này không có biến cần nhập.</p>
              )}
              {selected.type?.toUpperCase() === "OTP" ? (
                <p className="text-xs text-muted-foreground">
                  Mẫu OTP: <code>phut</code> lấy từ thời hạn OTP của mẫu.
                </p>
              ) : null}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Chọn mẫu tin nhắn để nhập nội dung biến.</p>
          )}
          <details className="text-sm">
            <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Nâng cao: nhập dữ liệu dạng JSON
            </summary>
            <div className="mt-2">
              <Textarea
                rows={6}
                value={jsonText}
                onChange={(e) => updateJson(e.target.value)}
                invalid={Boolean(jsonError)}
                errorMessage={jsonError ?? undefined}
              />
            </div>
          </details>
          {subscriptionBlock ? (
            <SubscriptionBlockedNotice message={subscriptionBlock} workspaceId={workspaceId} owner={owner} />
          ) : null}
          {oaNeedsReconnectWarning(data?.oa?.status) ? <OaReconnectWarning workspaceId={workspaceId} /> : null}
          <Button
            icon={<HiOutlinePaperAirplane className="size-4" />}
            type="button"
            disabled={sending || canSend === false}
            title={canSend === false ? "Workspace chưa có gói còn hạn nên chưa gửi được tin." : undefined}
            onClick={() => void send()}
          >
            {sending ? "Đang gửi…" : "Gửi tin"}
          </Button>
        </Card>
        {selected ? (
          <Card className="flex min-w-0 flex-col gap-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Xem trước</p>
            <TemplatePreview
                type={toPreviewType(selected.type)}
                title={selected.title ?? ""}
                content={selected.content ?? ""}
                placeholders={values}
                placeholderLabels={previewLabels}
                secondaryContent={selected.secondaryContent ?? ""}
                minutes={String(selected.otpExpiryMinutes ?? 5)}
                logoUrl={resolvePublicAssetUrl(oa?.logoLightUrl)}
                placeholderOrder={selected.placeholderOrder}
                content2={selected.content2 ?? ""}
                secondaryContent2={selected.secondaryContent2 ?? ""}
                ctaButtons={(selected.ctaButtons ?? []).map((b) => ({ ...b, label: b.label ?? "", target: b.target ?? "" }))}
              />
          </Card>
        ) : null}
      </div>
    </div>
  );
}
