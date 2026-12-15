"use client";

import * as React from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { HiOutlineEllipsisVertical } from "react-icons/hi2";
import { cn } from "@/lib/cn";

export type MenuActionItem = {
  key: string;
  label: React.ReactNode;
  icon?: React.ReactNode;
  /** Có `href` thì render `next/link`; ngược lại là nút bấm gọi `onClick`. */
  href?: string;
  onClick?: () => void;
  disabled?: boolean;
  /** Tooltip — dùng để giải thích vì sao mục bị khóa. */
  title?: string;
  /** Hành động nguy hiểm (vd ngừng kích hoạt): chữ đỏ, tách bằng đường kẻ phía trên. */
  danger?: boolean;
};

type MenuActionsProps = {
  items: MenuActionItem[];
  /** Khóa cả nút ba chấm (vd đang xử lý một hành động của dòng này). */
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
};

const MENU_WIDTH = 224;
const GAP = 4;
const VIEWPORT_PADDING = 8;

type Position = { top?: number; bottom?: number; left: number };

/**
 * Nút ba chấm gom các hành động của một dòng vào menu thả xuống.
 * Menu render qua portal + `position: fixed` để không bị `overflow` của bảng cắt mất.
 */
export function MenuActions({ items, disabled = false, className, "aria-label": ariaLabel = "Thao tác" }: MenuActionsProps) {
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);
  const [open, setOpen] = React.useState(false);
  const [pos, setPos] = React.useState<Position | null>(null);
  const menuId = React.useId();

  const close = React.useCallback((restoreFocus = false) => {
    setOpen(false);
    setPos(null);
    if (restoreFocus) triggerRef.current?.focus();
  }, []);

  // Tính vị trí sau khi mở: căn phải theo nút, lật lên trên nếu phía dưới không đủ chỗ.
  React.useLayoutEffect(() => {
    if (!open) return;
    const trigger = triggerRef.current;
    const menu = menuRef.current;
    if (!trigger || !menu) return;
    const rect = trigger.getBoundingClientRect();
    const menuHeight = menu.offsetHeight;
    const left = Math.max(VIEWPORT_PADDING, Math.min(rect.right - MENU_WIDTH, window.innerWidth - MENU_WIDTH - VIEWPORT_PADDING));
    const fitsBelow = rect.bottom + GAP + menuHeight <= window.innerHeight - VIEWPORT_PADDING;
    setPos(fitsBelow ? { top: rect.bottom + GAP, left } : { bottom: window.innerHeight - rect.top + GAP, left });
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      const t = e.target as Node;
      if (menuRef.current?.contains(t) || triggerRef.current?.contains(t)) return;
      close();
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        close(true);
      }
    }
    // Menu đang `fixed`: cuộn/đổi cỡ cửa sổ làm nó lệch khỏi nút nên đóng luôn cho gọn.
    function onViewportChange() {
      close();
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onViewportChange);
    window.addEventListener("scroll", onViewportChange, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onViewportChange);
      window.removeEventListener("scroll", onViewportChange, true);
    };
  }, [open, close]);

  // Mở bằng bàn phím: focus mục đầu tiên dùng được.
  React.useEffect(() => {
    if (!open || !pos) return;
    menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])')?.focus();
  }, [open, pos]);

  function onMenuKeyDown(e: React.KeyboardEvent) {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    const els = Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])') ?? []);
    if (els.length === 0) return;
    const current = els.indexOf(document.activeElement as HTMLElement);
    let next = current;
    if (e.key === "ArrowDown") next = (current + 1) % els.length;
    else if (e.key === "ArrowUp") next = (current - 1 + els.length) % els.length;
    else if (e.key === "Home") next = 0;
    else next = els.length - 1;
    els[next]?.focus();
  }

  function itemClass(item: MenuActionItem) {
    return cn(
      "flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm transition-colors focus-visible:outline-none",
      item.disabled
        ? "cursor-not-allowed text-muted-foreground opacity-60"
        : item.danger
          ? "cursor-pointer text-red-600 hover:bg-red-500/10 focus-visible:bg-red-500/10"
          : "cursor-pointer text-foreground hover:bg-surface-muted focus-visible:bg-surface-muted",
    );
  }

  const menu = open ? (
    <div
      ref={menuRef}
      id={menuId}
      role="menu"
      onKeyDown={onMenuKeyDown}
      style={{
        position: "fixed",
        width: MENU_WIDTH,
        left: pos?.left ?? 0,
        top: pos?.top,
        bottom: pos?.bottom,
        // Lần render đầu chỉ để đo chiều cao; ẩn đi cho tới khi có vị trí.
        visibility: pos ? "visible" : "hidden",
      }}
      className="z-[100] overflow-hidden rounded-xl border border-border bg-card py-1 shadow-lg"
    >
      {items.map((item) => {
        const content = (
          <>
            {item.icon ? (
              <span aria-hidden="true" className="inline-flex shrink-0 items-center text-base">
                {item.icon}
              </span>
            ) : null}
            <span className="min-w-0 flex-1 truncate">{item.label}</span>
          </>
        );
        const separator = item.danger ? <div role="separator" className="my-1 border-t border-border/70" /> : null;

        if (item.href && !item.disabled) {
          return (
            <React.Fragment key={item.key}>
              {separator}
              <Link
                href={item.href}
                role="menuitem"
                title={item.title}
                className={itemClass(item)}
                onClick={() => close()}
              >
                {content}
              </Link>
            </React.Fragment>
          );
        }

        return (
          <React.Fragment key={item.key}>
            {separator}
            <button
              type="button"
              role="menuitem"
              title={item.title}
              aria-disabled={item.disabled || undefined}
              className={itemClass(item)}
              onClick={() => {
                if (item.disabled) return;
                close();
                item.onClick?.();
              }}
            >
              {content}
            </button>
          </React.Fragment>
        );
      })}
    </div>
  ) : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        disabled={disabled}
        onClick={() => (open ? close() : setOpen(true))}
        className={cn(
          "inline-flex size-9 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 disabled:cursor-not-allowed disabled:opacity-50",
          open && "bg-surface-muted text-foreground",
          className,
        )}
      >
        <HiOutlineEllipsisVertical className="size-5" aria-hidden="true" />
      </button>
      {menu ? createPortal(menu, document.body) : null}
    </>
  );
}
