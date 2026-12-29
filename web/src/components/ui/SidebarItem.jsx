import React from "react";

export function SidebarItem({
  icon: Icon,
  label,
  active = false,
  badge,
  onClick,
  className = ""
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center w-full min-h-11 py-2.5 px-3.5 gap-2.5 rounded-xl text-[15px] transition-all border-0 text-left cursor-pointer outline-none focus:outline-none focus-visible:ring-2 focus-visible:ring-forest-100/60 motion-press ${
        active
          ? "bg-forest-600 text-white font-semibold shadow-sm border-l-4 border-terra-500 pl-2.5 ring-1 ring-white/15"
          : "text-white/85 font-medium hover:bg-white/10 hover:text-white"
      } ${className}`.trim()}
    >
      {Icon && (
        <Icon
          className={`w-[19px] h-[19px] shrink-0 ${
            active ? "text-white" : "text-emerald-50/85"
          }`}
        />
      )}
      <span className="flex-1 truncate">{label}</span>
      {badge && (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-terra-500 text-white">
          {badge}
        </span>
      )}
    </button>
  );
}

export default SidebarItem;

