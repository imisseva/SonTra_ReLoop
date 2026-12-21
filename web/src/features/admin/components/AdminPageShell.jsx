import React from "react";

export function AdminPageShell({ children, className = "", ...props }) {
  return (
    <div className={`admin-page-shell ${className}`.trim()} {...props}>
      {children}
    </div>
  );
}

export function AdminPageHeader({
  title,
  subtitle,
  actions,
  eyebrow = "Cổng quản trị BQL",
  breadcrumbs = [],
}) {
  return (
    <header className="admin-page-header">
      <div className="admin-page-header-copy">
        {(eyebrow || breadcrumbs.length > 0) && (
          <div className="admin-page-header-context">
            {eyebrow && <span>{eyebrow}</span>}
            {breadcrumbs.map((item) => (
              <React.Fragment key={item}>
                <span aria-hidden="true">/</span>
                <span>{item}</span>
              </React.Fragment>
            ))}
          </div>
        )}
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="admin-page-header-actions">{actions}</div>}
    </header>
  );
}

export default AdminPageShell;
