import React from 'react'

export default function BrandLogo({ className = 'w-7 h-7', alt = '', ...props }) {
  return <img src="/assets/logoTH.png" alt={alt} className={`object-contain ${className}`} {...props} />
}
