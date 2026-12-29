const MUTATION_RULES = [
  [/^\/accounts\/me\/?$/, ['user-profile', 'vendor-profile']],
  [/^\/accounts\/(users|staffs)(\/|$)/, ['admin-users', 'admin-dashboard', 'staff-stats']],
  [/^\/cms-chatbot\/community\/notifications(\/|$)/, ['notifications']],
  [/^\/cms-chatbot\/community\/posts(\/|$)/, ['community-posts', 'admin-content', 'admin-badges']],
  [/^\/cms-chatbot\/community\/admin\/posts(\/|$)/, ['community-posts', 'admin-content', 'admin-badges']],
  [/^\/cms-chatbot\/community\/events(\/|$)/, ['admin-content', 'admin-campaigns', 'community-posts']],
  [/^\/cms-chatbot\/(community\/)?incidents(\/|$)/, ['admin-content', 'admin-badges', 'admin-reports', 'staff-stats']],
  [/^\/tours\/my-bookings\/[^/]+\/complete\/?$/, ['user-bookings', 'vendor-bookings', 'vendor-dashboard', 'public-tours']],
  [/^\/tours\/my-bookings\/[^/]+\/refund-request\/?$/, ['user-bookings', 'vendor-bookings', 'admin-refunds', 'admin-badges', 'notifications']],
  [/^\/orders\/(booking|cart-checkout)\/?$/, ['user-bookings', 'vendor-bookings', 'vendor-dashboard', 'public-tours', 'admin-dashboard', 'flash-active-session', 'notifications']],
  [/^\/tours\/admin\/[^/]+\/review\/?$/, ['admin-tour-queue', 'admin-tour-detail', 'admin-badges', 'public-tours', 'vendor-tours', 'vendor-dashboard']],
  [/^\/tours\/([^/]+\/reviews|reviews)(\/|$)/, ['public-tours', 'vendor-reviews', 'vendor-dashboard', 'admin-reviews', 'admin-badges']],
  [/^\/tours\/vendor\/schedules(\/|$)/, ['vendor-tours', 'vendor-bookings', 'vendor-guides']],
  [/^\/(tours|vendors)\/inbox\/messages\/?$/, ['inbox-trips', 'notifications']],
  [/^\/vendors\/profile\/?$/, ['vendor-profile', 'vendor-dashboard']],
  [/^\/vendors\/(register|applications)(\/|$)/, ['admin-vendors', 'admin-vendor-stats', 'admin-badges']],
  [/^\/vendors\/bookings(\/|$)/, ['vendor-bookings', 'vendor-dashboard', 'user-bookings', 'public-tours', 'notifications']],
  [/^\/vendors\/tours(\/|$)/, ['vendor-tours', 'vendor-guides', 'vendor-dashboard', 'public-tours', 'admin-tour-queue', 'admin-badges']],
  [/^\/vendors\/guides(\/|$)/, ['vendor-guides', 'vendor-tours']],
  [/^\/vendors\/reviews(\/|$)/, ['vendor-reviews', 'vendor-dashboard', 'public-tours', 'admin-reviews']],
  [/^\/flash-sales(\/|$)/, ['vendor-flash-registrations', 'admin-campaigns', 'admin-badges', 'public-tours', 'flash-active-session']],
  [/^\/payments\/payouts(\/|$)/, ['admin-payouts', 'admin-dashboard', 'vendor-dashboard', 'notifications']],
  [/^\/payments\/refunds(\/|$)/, ['admin-refunds', 'admin-badges', 'user-bookings', 'vendor-bookings', 'vendor-dashboard', 'notifications']],
  [/^\/payments\/conservation-funds(\/|$)/, ['admin-funds', 'admin-dashboard', 'admin-reports']],
  [/^\/payments\/(paypal|payos|vnpay)(\/|$)/, ['user-bookings', 'vendor-bookings', 'vendor-dashboard', 'public-tours']],
  [/^\/challenging\/missions\/(attempts|admin|station-weigh-in)(\/|$)/, ['admin-missions', 'admin-badges', 'user-missions', 'user-eco-stats', 'user-badges', 'leaderboard', 'staff-stats']],
  [/^\/challenging\/missions\/[^/]+\/complete\/?$/, ['user-missions', 'user-eco-stats', 'user-badges', 'leaderboard', 'admin-missions', 'admin-badges']],
  [/^\/gamification\/admin\/vouchers(\/|$)/, ['admin-vouchers', 'marketplace']],
  [/^\/gamification\/rewards\/redeem\/?$/, ['marketplace', 'user-eco-stats', 'user-badges']],
]

const REALTIME_EVENT_DOMAINS = {
  POST_CREATED: ['community-posts', 'admin-content', 'admin-badges'],
  POST_STATUS_CHANGED: ['community-posts', 'admin-content', 'admin-badges', 'notifications'],
  INCIDENT_REPORTED: ['admin-content', 'admin-badges', 'admin-reports', 'staff-stats', 'notifications'],
  ORDER_BOOKED: ['user-bookings', 'vendor-bookings', 'vendor-dashboard', 'public-tours', 'admin-dashboard', 'admin-badges', 'notifications', 'flash-active-session'],
  TOUR_REVIEWED: ['public-tours', 'vendor-reviews', 'vendor-dashboard', 'admin-reviews', 'admin-badges'],
  FLASH_SALE_SLOT_UPDATED: ['vendor-flash-registrations', 'admin-campaigns', 'public-tours', 'flash-active-session'],
}

function normalizePath(url) {
  const withoutOrigin = String(url || '').replace(/^https?:\/\/[^/]+/i, '')
  const path = withoutOrigin.split('?')[0].split('#')[0]
  const normalized = path.startsWith('/') ? path : `/${path}`
  return normalized.replace(/^\/api\/v1(?=\/)/i, '')
}

export function getInvalidationDomainsForMutation(method, url) {
  const normalizedMethod = String(method || '').toLowerCase()
  if (!url || normalizedMethod === 'get' || normalizedMethod === 'head' || normalizedMethod === 'options') {
    return []
  }

  const path = normalizePath(url)
  const domains = new Set()
  for (const [pattern, mappedDomains] of MUTATION_RULES) {
    if (pattern.test(path)) {
      for (const domain of mappedDomains) domains.add(domain)
    }
  }
  return Array.from(domains)
}

export async function invalidateQueryDomains(queryClient, domains) {
  if (!queryClient || !Array.isArray(domains) || domains.length === 0) return
  const domainSet = new Set(domains.filter(Boolean))
  if (domainSet.size === 0) return

  await queryClient.invalidateQueries({
    predicate: (query) => Array.isArray(query.queryKey) && domainSet.has(query.queryKey[1]),
  })
}

export async function invalidateForRealtimeEvent(queryClient, eventType) {
  const domains = REALTIME_EVENT_DOMAINS[eventType]
  if (!domains) return
  await invalidateQueryDomains(queryClient, domains)
}
