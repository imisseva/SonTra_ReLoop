import React from "react";

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionText,
  onAction,
  className = ""
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center p-10 sm:p-14 bg-surface-card rounded-2xl shadow-sm ring-1 ring-forest-900/5 text-center gap-3.5 transition-all ${className}`.trim()}
    >
      {Icon && (
        <div className="w-14 h-14 rounded-2xl bg-forest-50 text-forest-600 flex items-center justify-center ring-1 ring-forest-600/15">
          <Icon className="w-7 h-7 stroke-[1.6]" />
        </div>
      )}

      {title && (
        <h3 className="text-base sm:text-lg font-bold font-fraunces text-forest-900 m-0">
          {title}
        </h3>
      )}

      {description && (
        <p className="text-sm sm:text-base text-slate-600 max-w-md font-be-vietnam leading-relaxed m-0">
          {description}
        </p>
      )}

      {actionText && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-2 min-h-10 py-2.5 px-6 rounded-xl bg-forest-600 hover:bg-forest-700 text-white text-sm font-bold font-be-vietnam border-0 cursor-pointer transition-all shadow-sm focus-visible:ring-2 focus-visible:ring-forest-600/40"
        >
          {actionText}
        </button>
      )}
    </div>
  );
}

export default EmptyState;

