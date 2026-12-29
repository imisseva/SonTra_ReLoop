import React, { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Building2, Check, ChevronDown, ChevronsUpDown, LogOut, Menu, User } from "lucide-react";
import { usePageTitle, usePageTitleValue } from "../../context/PageTitleContext";

/**
 * Custom ARIA Listbox dropdown (replaces native <select> with full keyboard support).
 */
export function SaasSelect({ label, value, options, onChange, className = "" }) {
  const [open, setOpen] = useState(false);
  const [focusIdx, setFocusIdx] = useState(() =>
    Math.max(0, options.findIndex((opt) => opt.value === value))
  );
  const [menuStyle, setMenuStyle] = useState(null);
  const wrapRef = useRef(null);
  const menuRef = useRef(null);
  const listId = useId();

  const selectedOption = options.find((opt) => opt.value === value) || options[0];

  useEffect(() => {
    if (typeof document === "undefined") return undefined;
    const handleOutside = (event) => {
      const inWrap = wrapRef.current && wrapRef.current.contains(event.target);
      const inMenu = menuRef.current && menuRef.current.contains(event.target);
      if (!inWrap && !inMenu) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  useLayoutEffect(() => {
    if (typeof window === "undefined" || !open || !wrapRef.current) return undefined;
    const updatePosition = () => {
      if (!wrapRef.current) return;
      const rect = wrapRef.current.getBoundingClientRect();
      const estimatedMenuHeight = Math.min(260, options.length * 36 + 12);
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      const openUpward = spaceBelow < estimatedMenuHeight && spaceAbove > spaceBelow;
      setMenuStyle({
        position: "fixed",
        left: `${rect.left}px`,
        minWidth: `${rect.width}px`,
        maxHeight: "260px",
        overflowY: "auto",
        zIndex: 9999,
        ...(openUpward
          ? { top: "auto", bottom: `${window.innerHeight - rect.top + 4}px` }
          : { top: `${rect.bottom + 4}px`, bottom: "auto" }),
      });
    };
    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, options.length]);

  const handleKeyDown = (event) => {
    if (!open && ["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key)) {
      event.preventDefault();
      setOpen(true);
      return;
    }
    if (!open) return;

    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      if (options.length === 0) return;
      setFocusIdx((prev) => (prev + 1) % options.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (options.length === 0) return;
      setFocusIdx((prev) => (prev - 1 + options.length) % options.length);
    } else if (event.key === "Home") {
      event.preventDefault();
      setFocusIdx(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setFocusIdx(Math.max(0, options.length - 1));
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      const chosen = options[focusIdx];
      if (chosen && !chosen.disabled) {
        onChange(chosen.value);
        setOpen(false);
      }
    }
  };

  return (
    <div ref={wrapRef} className={`sr-select-wrap ${open ? "is-open" : ""} ${className}`}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={label}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={handleKeyDown}
        className="sr-select-trigger"
      >
        <span>{label ? `${label}: ${selectedOption?.label}` : selectedOption?.label}</span>
        <ChevronDown size={14} aria-hidden="true" />
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <ul
            ref={menuRef}
            id={listId}
            role="listbox"
            aria-label={label}
            style={menuStyle || { position: "fixed", visibility: "hidden", zIndex: 9999 }}
            className="sr-select-menu motion-popover-enter"
          >
            {options.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isDisabled = Boolean(opt.disabled);
              return (
                <li
                  key={opt.value}
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={isDisabled || undefined}
                  onMouseEnter={() => {
                    if (!isDisabled) setFocusIdx(idx);
                  }}
                  onClick={() => {
                    if (isDisabled) return;
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`sr-select-option ${isSelected ? "is-selected" : ""} ${
                    focusIdx === idx && !isDisabled ? "is-focused" : ""
                  } ${isDisabled ? "is-disabled" : ""}`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{opt.label}</span>
                    {opt.hint && (
                      <span className="sr-select-option-hint truncate">{opt.hint}</span>
                    )}
                  </span>
                  {isSelected && <Check size={14} className="shrink-0" aria-hidden="true" />}
                </li>
              );
            })}
          </ul>,
          document.body
        )}
    </div>
  );
}

/**
 * Page toolbar: the topbar owns the page title, so this keeps only the
 * subtitle and the page actions (tabs, filters, buttons).
 */
export function PageHeader({ title, subtitle, actions }) {
  const pageTitleContext = usePageTitleValue();
  const inLayout = Boolean(pageTitleContext);
  usePageTitle(title);

  if (inLayout && !subtitle && !actions) return null;
  if (!inLayout && !title && !subtitle && !actions) return null;

  return (
    <header className="sr-page-header">
      <div className="sr-page-titles">
        {!inLayout && <h1 className="sr-h1">{title}</h1>}
        {subtitle && <p className="sr-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

/**
 * Unified sticky topbar shared across User, Vendor, and Admin portals.
 */
export function PortalTopbar({
  title,
  menuAriaLabel = "Mở menu điều hướng",
  onOpenMenu,
  leftExtra = null,
  rightContent = null,
}) {
  return (
    <header className="sr-topbar">
      <div className="sr-topbar-left">
        <button
          type="button"
          aria-label={menuAriaLabel}
          className="sr-menu-btn"
          onClick={onOpenMenu}
        >
          <Menu size={18} strokeWidth={1.75} />
        </button>

        <div className="sr-topbar-heading">
          <h1 className="sr-topbar-title m-0">{title}</h1>
          <span className="sr-topbar-accent-bar" aria-hidden="true" />
        </div>

        {leftExtra}
      </div>

      <div className="sr-topbar-right">{rightContent}</div>
    </header>
  );
}

/**
 * Floating tooltip rendered next to collapsed sidebar rail icons.
 */
export function SidebarRailTooltip({ tooltip }) {
  if (!tooltip) return null;
  return (
    <div
      role="tooltip"
      className="sr-rail-tooltip"
      style={{ top: `${tooltip.top}px`, left: `${tooltip.left}px` }}
    >
      {tooltip.label}
    </div>
  );
}

/**
 * Popover menu anchored to the bottom sidebar user/company avatar card.
 */
export function SidebarUserMenu({
  ariaLabel,
  className = "sr-sidebar-user",
  children,
  profileLabel = "Hồ sơ",
  profileIcon: ProfileIcon = User,
  onProfile,
  onLogout,
  isProfileActive = false,
  onMouseEnter,
  onMouseLeave,
  onFocus,
  onBlur,
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open || typeof document === "undefined") return undefined;
    const handleOutside = (event) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative w-full">
      {open && (
        <div
          role="menu"
          aria-label={ariaLabel}
          className="absolute bottom-full left-0 mb-2 min-w-[216px] w-full rounded-2xl border border-[var(--sr-border-strong)] bg-[var(--sr-bg-surface)] shadow-xl p-1.5 z-50 motion-popover-enter"
        >
          <button
            type="button"
            role="menuitem"
            aria-current={isProfileActive ? "page" : undefined}
            onClick={() => {
              setOpen(false);
              onProfile?.();
            }}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold border-0 cursor-pointer text-left transition-colors ${
              isProfileActive
                ? "bg-[var(--sr-accent-soft)] text-[var(--sr-accent-ink)]"
                : "bg-transparent text-[var(--sr-text-primary)] hover:bg-[var(--sr-bg-page)]"
            }`}
          >
            <ProfileIcon size={15} className="shrink-0" aria-hidden="true" />
            <span>{profileLabel}</span>
          </button>

          <div className="my-1 border-t border-[var(--sr-border)]" />

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onLogout?.();
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 border-0 bg-transparent cursor-pointer text-left transition-colors"
          >
            <LogOut size={15} className="shrink-0" aria-hidden="true" />
            <span>Đăng xuất</span>
          </button>
        </div>
      )}

      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={ariaLabel}
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
        onFocus={onFocus}
        onBlur={onBlur}
        onClick={() => setOpen((prev) => !prev)}
        className={className}
      >
        {children}
        <ChevronsUpDown
          size={14}
          strokeWidth={1.75}
          className="sr-user-chevron shrink-0 ml-auto"
          aria-hidden="true"
        />
      </button>
    </div>
  );
}
