export const CACHE_BUSTER = 'sontra-rq-v1'

export const QUERY_TIERS = {
  CATALOG: {
    staleTime: 5 * 60_000,
    gcTime: 24 * 60 * 60_000,
    meta: { persist: true },
  },
  PORTAL: {
    staleTime: 60_000,
    gcTime: 24 * 60 * 60_000,
    meta: { persist: true },
  },
  VOLATILE: {
    staleTime: 15_000,
    gcTime: 30 * 60_000,
    meta: { persist: true },
  },
  REALTIME: {
    staleTime: 0,
    gcTime: 5 * 60_000,
    meta: { persist: false },
  },
}

function defaultStorage() {
  return typeof localStorage !== 'undefined' ? localStorage : null
}

export function resolveAuthScope(storage = defaultStorage()) {
  if (!storage || typeof storage.getItem !== 'function') return 'anon'
  try {
    const rawUser = storage.getItem('user_info')
    if (rawUser) {
      const parsed = JSON.parse(rawUser)
      if (parsed?.id !== undefined && parsed?.id !== null && String(parsed.id) !== '') {
        return `user:${parsed.id}`
      }
    }
  } catch {
    // ignore malformed user_info
  }
  try {
    const token = storage.getItem('access_token')
    if (token) return `tok:${String(token).slice(-16)}`
  } catch {
    // ignore storage read errors
  }
  return 'anon'
}

const scopedKey = (domain, ...parts) => {
  const cleaned = []
  for (const part of parts) {
    if (part !== undefined) cleaned.push(part)
  }
  return [resolveAuthScope(), domain, ...cleaned]
}

export const qk = {
  publicTours: (params) => scopedKey('public-tours', params),
  publicTourSlug: (slug) => scopedKey('public-tours', 'slug', slug),
  userProfile: () => scopedKey('user-profile'),
  userEcoStats: () => scopedKey('user-eco-stats'),
  userMissions: () => scopedKey('user-missions'),
  userBookings: () => scopedKey('user-bookings'),
  marketplace: (section) => scopedKey('marketplace', section),
  userBadges: () => scopedKey('user-badges'),
  userCertificates: () => scopedKey('user-certificates'),
  communityPosts: (params) => scopedKey('community-posts', params),
  leaderboard: () => scopedKey('leaderboard'),
  notifications: () => scopedKey('notifications'),
  inboxTrips: (role) => scopedKey('inbox-trips', role),
  vendorProfile: () => scopedKey('vendor-profile'),
  vendorDashboard: (period) => scopedKey('vendor-dashboard', period),
  vendorBookings: () => scopedKey('vendor-bookings'),
  vendorTours: () => scopedKey('vendor-tours'),
  vendorGuides: () => scopedKey('vendor-guides'),
  vendorGuideSchedules: (params) => scopedKey('vendor-guides', 'schedules', params),
  guideSchedules: () => scopedKey('guide-schedules'),
  vendorReviews: (params) => scopedKey('vendor-reviews', params),
  vendorFlashRegistrations: () => scopedKey('vendor-flash-registrations'),
  adminBadges: () => scopedKey('admin-badges'),
  adminDashboard: (period) => scopedKey('admin-dashboard', period),
  adminReviews: (params) => scopedKey('admin-reviews', params),
  adminTourQueue: (params) => scopedKey('admin-tour-queue', params),
  adminTourDetail: (id) => scopedKey('admin-tour-detail', id),
  adminVendors: (params) => scopedKey('admin-vendors', params),
  adminVendorStats: () => scopedKey('admin-vendor-stats'),
  adminReports: (range) => scopedKey('admin-reports', range),
  adminPayouts: () => scopedKey('admin-payouts'),
  adminRefunds: () => scopedKey('admin-refunds'),
  adminFunds: () => scopedKey('admin-funds'),
  adminUsers: (role, params) => scopedKey('admin-users', role, params),
  adminContent: (tab, params) => scopedKey('admin-content', tab, params),
  adminCampaigns: () => scopedKey('admin-campaigns'),
  adminVouchers: (params) => scopedKey('admin-vouchers', params),
  adminMissions: () => scopedKey('admin-missions'),
  staffStats: () => scopedKey('staff-stats'),
}
