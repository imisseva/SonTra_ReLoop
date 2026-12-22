import React from 'react'

export default function BrandLogo({ className = 'w-7 h-7', alt = '', ...props }) {
  return (
    <picture className="contents">
      <source type="image/webp" srcSet="/assets/logoTH.webp" />
      <img
        src="/assets/logoTH.png"
        alt={alt}
        width={48}
        height={48}
        decoding="async"
        className={`object-contain ${className}`}
        {...props}
      />
    </picture>
  )
}
