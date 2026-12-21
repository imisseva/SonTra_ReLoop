import React from "react";
import { Search } from "lucide-react";

export function AdminStatCard({ label, value, helper, tone = "neutral", icon: Icon }) {
  return (
    <article className={`admin-stat-card is-${tone}`}>
      <div className="admin-stat-card-head">
        <span>{label}</span>
        {Icon && <Icon size={17} aria-hidden="true" />}
      </div>
      <strong>{value}</strong>
      {helper && <small>{helper}</small>}
    </article>
  );
}

export function AdminSearchInput({ value, onChange, placeholder, ariaLabel = "Tìm kiếm" }) {
  return (
    <label className="admin-search-input">
      <Search size={15} aria-hidden="true" />
      <input type="search" value={value} onChange={onChange} placeholder={placeholder} aria-label={ariaLabel} />
    </label>
  );
}

export function AdminStatusBadge({ children, tone = "neutral" }) {
  return <span className={`admin-status-badge is-${tone}`}>{children}</span>;
}

export function AdminEmptyState({ title = "Chưa có dữ liệu", description = "" }) {
  return <div className="admin-empty-state"><strong>{title}</strong>{description && <span>{description}</span>}</div>;
}

export function AdminLoadingState({ label = "Đang tải dữ liệu…" }) {
  return <div className="admin-loading-state" role="status" aria-live="polite"><span className="admin-loading-dot" />{label}</div>;
}
