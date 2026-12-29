import React, { useEffect } from "react";
import { AlertTriangle, CheckCircle2, Info, RefreshCw, X } from "lucide-react";

/**
 * Full-width empty state card for User Role lists and grids.
 */
export function UserEmptyState({ icon: Icon, title, description, action, className = "" }) {
  return (
    <div className={`sr-empty-state col-span-full ${className}`}>
      {Icon && (
        <span className="sr-empty-icon" aria-hidden="true">
          <Icon size={22} strokeWidth={1.75} />
        </span>
      )}
      <h3 className="sr-empty-title">{title}</h3>
      {description && <p className="sr-empty-desc">{description}</p>}
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}

/**
 * Shimmering loading skeleton for User Role card grids or rows.
 */
export function UserLoadingSkeleton({ count = 3, variant = "card", className = "" }) {
  return (
    <>
      {Array.from({ length: count }).map((_, idx) =>
        variant === "row" ? (
          <div
            key={`sk-row-${idx}`}
            className={`sr-skeleton-card col-span-full ${className}`}
            aria-hidden="true"
          >
            <div className="flex items-center gap-3">
              <span className="sr-skeleton-line w-10 h-10 shrink-0 rounded-xl" />
              <div className="flex-1 flex flex-col gap-2">
                <span className="sr-skeleton-line h-4 w-2/5" />
                <span className="sr-skeleton-line h-3 w-3/5" />
              </div>
            </div>
          </div>
        ) : (
          <article key={`sk-card-${idx}`} className={`sr-skeleton-card ${className}`} aria-hidden="true">
            <span className="sr-skeleton-line w-10 h-10 rounded-xl" />
            <span className="sr-skeleton-line h-4 w-3/4" />
            <span className="sr-skeleton-line h-3 w-1/2" />
            <span className="sr-skeleton-line h-9 w-full mt-2 rounded-lg" />
          </article>
        )
      )}
    </>
  );
}

/**
 * Unified error alert box with optional retry button.
 */
export function UserErrorState({ title = "Không thể tải dữ liệu", message, onRetry }) {
  return (
    <div className="sr-error-state col-span-full" role="alert">
      <div className="flex items-start gap-3 min-w-0">
        <AlertTriangle size={20} className="shrink-0 mt-0.5" aria-hidden="true" />
        <div className="min-w-0">
          <p className="m-0 text-sm font-semibold">{title}</p>
          {message && <p className="m-0 mt-0.5 text-xs opacity-90">{message}</p>}
        </div>
      </div>
      {onRetry && (
        <button type="button" onClick={onRetry} className="sr-btn sr-btn-secondary sr-btn-sm shrink-0">
          <RefreshCw size={14} aria-hidden="true" />
          <span>Thử lại</span>
        </button>
      )}
    </div>
  );
}

/**
 * Accessible modal shell scoped to User Role Design System v3.
 */
export function UserModalShell({
  isOpen,
  onClose,
  title,
  subtitle,
  maxWidth = "max-w-xl",
  children,
  footer,
}) {
  useEffect(() => {
    if (!isOpen || typeof window === "undefined") return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="sr-user-scope sr-modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className={`sr-modal-panel ${maxWidth}`} onClick={(event) => event.stopPropagation()}>
        <header className="sr-modal-header">
          <div className="min-w-0">
            <h2 className="m-0 text-base font-semibold text-[var(--sr-text-primary)]">{title}</h2>
            {subtitle && <p className="m-0 mt-1 text-xs text-[var(--sr-text-secondary)]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="w-8 h-8 rounded-lg inline-flex items-center justify-center border border-[var(--sr-border-strong)] bg-[var(--sr-bg-surface)] text-[var(--sr-text-secondary)] hover:bg-[var(--sr-bg-subtle)] cursor-pointer shrink-0 transition-colors"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </header>
        <div className="sr-modal-body">{children}</div>
        {footer && <footer className="sr-modal-footer">{footer}</footer>}
      </div>
    </div>
  );
}

/**
 * Accessible toast notification banner replacing native alert().
 */
export function UserToast({ message, tone = "success", onClose }) {
  if (!message) return null;
  const Icon = tone === "error" || tone === "warning" ? AlertTriangle : tone === "info" ? Info : CheckCircle2;
  return (
    <div className={`sr-toast is-${tone}`} role="status" aria-live="polite">
      <Icon size={18} className="shrink-0 mt-0.5" aria-hidden="true" />
      <span className="flex-1 min-w-0">{message}</span>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng thông báo"
          className="border-0 bg-transparent p-0.5 text-current opacity-75 hover:opacity-100 cursor-pointer shrink-0"
        >
          <X size={15} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
