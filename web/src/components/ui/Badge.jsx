import React from "react";

export function Badge({
  children,
  variant = "forest", // 'forest' | 'sun' | 'danger' | 'neutral' | 'outline'
  size = "sm",       // 'sm' | 'md'
  icon: Icon,
  className = "",
  ...props
}) {
  const variantStyles = {
    forest: "bg-forest-50 text-forest-700 ring-1 ring-inset ring-forest-600/15",
    terra: "bg-terra-50 text-terra-600 ring-1 ring-inset ring-terra-500/20",
    sun: "bg-terra-50 text-terra-600 ring-1 ring-inset ring-terra-500/20",
    danger: "bg-danger-50 text-danger-700 ring-1 ring-inset ring-danger-600/20",
    neutral: "bg-forest-50/60 text-forest-900/80 ring-1 ring-inset ring-forest-900/10",
    outline: "bg-transparent text-forest-900 ring-1 ring-inset ring-forest-900/20"
  };

  const sizeStyles = {
    sm: "min-h-6 px-2.5 py-0.5 text-xs",
    md: "min-h-8 px-3 py-1 text-sm"
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-semibold rounded-full font-be-vietnam shrink-0 transition-colors ${variantStyles[variant] || variantStyles.forest} ${sizeStyles[size] || sizeStyles.sm} ${className}`.trim()}
      {...props}
    >
      {Icon && <Icon className="w-3.5 h-3.5 shrink-0" />}
      {children}
    </span>
  );
}

export default Badge;

