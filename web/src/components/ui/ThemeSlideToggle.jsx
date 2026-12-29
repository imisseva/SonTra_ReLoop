import React from "react";
import { Moon, Sun } from "lucide-react";

/**
 * Sliding pill switch for toggling between Light and Dark mode in the customer topbar.
 */
export default function ThemeSlideToggle({ isDark, onToggle, className = "" }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={isDark ? "Chuyển sang chế độ sáng" : "Chuyển sang chế độ tối"}
      title={
        isDark
          ? "Chế độ tối đang bật · Trượt để chuyển sang chế độ sáng"
          : "Chế độ sáng đang bật · Trượt để chuyển sang chế độ tối"
      }
      onClick={onToggle}
      className={`sr-theme-switch ${isDark ? "is-dark" : ""} ${className}`.trim()}
    >
      <span className="sr-theme-switch-track" aria-hidden="true">
        <Sun size={12} strokeWidth={2} className="sr-theme-switch-icon is-sun" />
        <Moon size={12} strokeWidth={2} className="sr-theme-switch-icon is-moon" />
      </span>
      <span className="sr-theme-switch-thumb" aria-hidden="true">
        {isDark ? (
          <Moon size={13} strokeWidth={2.2} />
        ) : (
          <Sun size={13} strokeWidth={2.2} />
        )}
      </span>
    </button>
  );
}
