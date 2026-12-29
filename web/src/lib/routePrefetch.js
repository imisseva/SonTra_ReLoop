import { api } from './axios'
import { appQueryClient } from './queryClient'
import { QUERY_TIERS, qk } from './queryKeys'
import { authService } from '../features/auth/api/authService'
import { missionService } from '../services/missionService'
import { rewardService } from '../services/rewardService'
import flashSaleService from '../services/flashSaleService'
import { adminTourService } from '../services/adminTourService'
import { vendorApplicationService } from '../services/vendorApplicationService'
import { getStoredStaffPermissions, hasStaffPermission } from './staffPermissions'

const prefetchedChunks = new Set()

function normalizePathname(rawPath) {
  const withoutQuery = String(rawPath || '').split('?')[0].split('#')[0]
  if (!withoutQuery || withoutQuery === '/') return '/'
  return withoutQuery.replace(/\/+$/, '') || '/'
}

function readStoredUser() {
  if (typeof localStorage === 'undefined' || typeof localStorage.getItem !== 'function') {
    return null
  }
  try {
    const raw = localStorage.getItem('user_info')
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

const fetchPublicToursList = async (params) => {
  const res = await api.get('/tours/', params ? { params } : undefined)
  const payload = res.data?.status === 'success' ? res.data.data : res.data
  if (!Array.isArray(payload)) {
    throw new Error('Invalid tours payload')
  }
  return params?.limit ? payload.slice(0, params.limit) : payload
}

const fetchUserBookings = async () => {
  const res = await api.get('/tours/my-bookings/')
  if (res.data?.status === 'success' && Array.isArray(res.data.data)) {
    return res.data.data
  }
  throw new Error('Invalid bookings payload')
}

const fetchCommunityPosts = async (feedType = 'all') => {
  const res = await api.get(`/cms-chatbot/community/posts/?feed_type=${feedType}&location=all`)
  if (!Array.isArray(res.data?.data)) {
    throw new Error('Invalid community posts payload')
  }
  return {
    items: res.data.data,
    can_post: typeof res.data?.can_post === 'boolean' ? res.data.can_post : true,
  }
}

const fetchLeaderboard = async () => {
  const res = await api.get('/cms-chatbot/community/leaderboard/')
  return Array.isArray(res.data?.data) ? res.data.data.slice(0, 5) : []
}

const fetchCustomerInboxTrips = async () => {
  const user = readStoredUser()
  const params = {}
  if (user?.id !== undefined && user?.id !== null) params.customer_id = user.id
  if (user?.email) params.email = user.email
  const res = await api.get('/tours/inbox/trips/', { params })
  if (res.data?.status === 'success' && Array.isArray(res.data.data)) {
    return res.data.data
  }
  throw new Error('Invalid customer inbox trips payload')
}

const fetchVendorInboxTrips = async () => {
  const res = await api.get('/vendors/inbox/trips/')
  if (res.data?.status === 'success' && Array.isArray(res.data.data)) {
    return res.data.data
  }
  throw new Error('Invalid vendor inbox trips payload')
}

const fetchVendorProfile = async () => {
  const res = await api.get('/vendors/profile/', { timeout: 15000 })
  if (res.data?.status === 'success' && res.data.data && typeof res.data.data === 'object') {
    return res.data.data
  }
  throw new Error('Invalid vendor profile payload')
}

const fetchVendorDashboard = async (period = '3m') => {
  const res = await api.get('/vendors/dashboard/', { params: { period }, timeout: 15000 })
  if (res.data?.status === 'success' && res.data.data && typeof res.data.data === 'object') {
    return res.data.data
  }
  throw new Error('Invalid vendor dashboard payload')
}

const fetchVendorBookings = async () => {
  const res = await api.get('/vendors/bookings/')
  if (res.data?.status === 'success' && Array.isArray(res.data.data?.bookings)) {
    return res.data.data.bookings
  }
  throw new Error('Invalid vendor bookings payload')
}

const fetchVendorTours = async () => {
  const res = await api.get('/vendors/tours/')
  if (res.data?.status === 'success' && Array.isArray(res.data.data)) {
    return res.data.data
  }
  throw new Error('Invalid vendor tours payload')
}

const fetchVendorGuides = async () => {
  const res = await api.get('/vendors/guides/')
  if (res.data?.status === 'success' && Array.isArray(res.data.data)) {
    return res.data.data
  }
  throw new Error('Invalid vendor guides payload')
}

function getDefaultReportDateRange() {
  const now = new Date()
  const toInputDate = (value) => {
    const local = new Date(value)
    return `${local.getFullYear()}-${String(local.getMonth() + 1).padStart(2, '0')}-${String(local.getDate()).padStart(2, '0')}`
  }
  return {
    start: toInputDate(new Date(now.getFullYear(), now.getMonth(), 1)),
    end: toInputDate(now),
  }
}

const fetchAdminDashboard = async (period = '3m') => {
  const [metricsRes, fundRes, incidentsRes, vendorStatsRes, tourQueueRes, missionQueueRes] =
    await Promise.allSettled([
      api.get('/gamification/admin/esg-metrics/', { params: { period } }),
      api.get('/payments/conservation-funds/'),
      api.get('/cms-chatbot/incidents/admin/'),
      vendorApplicationService.getStats(),
      api.get('/tours/admin/review-queue/', { params: { page_size: 1 } }),
      api.get('/challenging/missions/review-queue/'),
    ])

  const metrics =
    metricsRes.status === 'fulfilled' && metricsRes.value.data?.status === 'success'
      ? metricsRes.value.data.data
      : null
  const fundData =
    fundRes.status === 'fulfilled' &&
    fundRes.value.data &&
    Array.isArray(fundRes.value.data.allocations)
      ? fundRes.value.data
      : null
  const incidentsOk =
    incidentsRes.status === 'fulfilled' && Array.isArray(incidentsRes.value.data?.results)
  const vendorStatsOk =
    vendorStatsRes.status === 'fulfilled' &&
    vendorStatsRes.value &&
    typeof vendorStatsRes.value === 'object'
  const tourQueueOk =
    tourQueueRes.status === 'fulfilled' &&
    tourQueueRes.value.data?.metrics &&
    typeof tourQueueRes.value.data.metrics === 'object'
  const missionQueueOk =
    missionQueueRes.status === 'fulfilled' &&
    (typeof missionQueueRes.value.data?.count === 'number' ||
      Array.isArray(missionQueueRes.value.data?.results))

  if (!metrics && !fundData && !incidentsOk && !vendorStatsOk && !tourQueueOk && !missionQueueOk) {
    throw new Error('Invalid admin dashboard payload')
  }

  return {
    metrics,
    fundData,
    incidents: incidentsOk ? incidentsRes.value.data.results : [],
    queueCounts: {
      pendingVendors: vendorStatsOk ? Number(vendorStatsRes.value?.pending || 0) : 0,
      approvedVendors: vendorStatsOk
        ? Number(vendorStatsRes.value?.approved || vendorStatsRes.value?.active || 0)
        : 0,
      pendingTours: tourQueueOk
        ? Number(tourQueueRes.value.data?.metrics?.pending_approval || 0)
        : 0,
      publishedTours: tourQueueOk
        ? Number(tourQueueRes.value.data?.metrics?.published || 0)
        : 0,
      pendingMissions: missionQueueOk
        ? Number(
            missionQueueRes.value.data?.count ??
              missionQueueRes.value.data?.results?.length ??
              0
          )
        : 0,
    },
  }
}

const fetchAdminMissionsBundle = async () => {
  const [queueRes, adminMissionsRes] = await Promise.all([
    api.get('/challenging/missions/review-queue/'),
    api.get('/challenging/missions/admin/'),
  ])
  if (!queueRes.data || !Array.isArray(queueRes.data.results)) {
    throw new Error('Invalid mission review queue payload')
  }
  if (!adminMissionsRes.data?.data || typeof adminMissionsRes.data.data !== 'object') {
    throw new Error('Invalid admin missions payload')
  }
  return {
    queueItems: queueRes.data.results,
    missions: adminMissionsRes.data.data.missions || [],
    tourOptions: adminMissionsRes.data.data.tours || [],
  }
}

const CHUNK_LOADERS = {
  '/dashboard/home': () => import('../features/dashboard/pages/DashboardFigmaPage'),
  '/dashboard/trekking': () => import('../features/dashboard/pages/TrekkingFigmaPage'),
  '/dashboard/bookings': () => import('../features/dashboard/pages/BookingsPage'),
  '/dashboard/flash-sale': () => import('../features/dashboard/pages/FlashSaleFigmaPage'),
  '/dashboard/marketplace': () => import('../features/dashboard/pages/MarketplaceFigmaPage'),
  '/dashboard/tasks': () => import('../features/dashboard/pages/MissionsFigmaPage'),
  '/dashboard/community': () => import('../features/dashboard/pages/CommunityFigmaPage'),
  '/dashboard/inbox': () => import('../features/dashboard/pages/UserTripChatPage'),
  '/dashboard/assistant': () => import('../features/dashboard/pages/ReLoopAssistantPage'),
  '/dashboard/profile': () => import('../features/dashboard/pages/ProfileFigmaPage'),
  '/vendor/dashboard': () => import('../features/vendor/pages/VendorDashboardPage'),
  '/vendor/bookings': () => import('../features/vendor/pages/VendorBookingsPage'),
  '/vendor/experiences': () => import('../features/vendor/pages/VendorExperiencesPage'),
  '/vendor/inbox': () => import('../features/vendor/pages/VendorInboxPage'),
  '/vendor/assistant': () => import('../features/vendor/pages/VendorAssistantPage'),
  '/vendor/profile': () => import('../features/vendor/pages/VendorCompanyProfile'),
  '/admin/dashboard': () => import('../features/admin/pages/AdminDashboardPage'),
  '/admin/fund-allocation': () => import('../features/admin/pages/FundAllocationPage'),
  '/admin/vendors': () => import('../features/admin/pages/VendorApprovalsPage'),
  '/admin/tours': () => import('../features/admin/pages/TourReviewPage'),
  '/admin/reviews': () => import('../features/admin/pages/AdminReviewsPage'),
  '/admin/reports': () => import('../features/admin/pages/BusinessReportsPage'),
  '/admin/payouts': () => import('../features/admin/pages/BusinessPayoutsPage'),
  '/admin/content': () => import('../features/admin/pages/AdminContentPage'),
  '/admin/campaigns': () => import('../features/admin/pages/CampaignListPage'),
  '/admin/vouchers': () => import('../features/admin/pages/AdminVouchersPage'),
  '/admin/missions/review': () => import('../features/admin/pages/MissionReviewPage'),
  '/admin/users': () => import('../features/admin/pages/UserManagementPage'),
  '/admin/assistant': () => import('../features/dashboard/pages/ReLoopAssistantPage'),
  '/staff/dashboard': () => import('../features/staff/pages/StaffDashboardPage'),
}

const ROUTE_ALIASES = {
  '/tours': '/tour',
  '/dashboard': '/dashboard/home',
  '/dashboard/missions': '/dashboard/tasks',
  '/vendor': '/vendor/dashboard',
  '/partner/dashboard': '/vendor/dashboard',
  '/partner/bookings': '/vendor/bookings',
  '/partner/experiences': '/vendor/experiences',
  '/partner/inbox': '/vendor/inbox',
  '/partner/assistant': '/vendor/assistant',
  '/partner/profile': '/vendor/profile',
}

function getQuerySpecs(canonicalPath) {
  switch (canonicalPath) {
    case '/tour':
      return [
        { queryKey: qk.publicTours(), queryFn: () => fetchPublicToursList(), ...QUERY_TIERS.CATALOG },
      ]
    case '/dashboard/home':
      return [
        {
          queryKey: qk.publicTours({ limit: 4 }),
          queryFn: () => fetchPublicToursList({ limit: 4 }),
          ...QUERY_TIERS.CATALOG,
        },
        { queryKey: qk.userBookings(), queryFn: fetchUserBookings, ...QUERY_TIERS.PORTAL },
      ]
    case '/dashboard/trekking':
      return [
        { queryKey: qk.publicTours(), queryFn: () => fetchPublicToursList(), ...QUERY_TIERS.CATALOG },
      ]
    case '/dashboard/bookings':
      return [{ queryKey: qk.userBookings(), queryFn: fetchUserBookings, ...QUERY_TIERS.PORTAL }]
    case '/dashboard/marketplace':
      return [
        {
          queryKey: qk.marketplace('rewards'),
          queryFn: async () => {
            const data = await rewardService.fetchRewards()
            if (!Array.isArray(data)) throw new Error('Invalid rewards payload')
            return data
          },
          ...QUERY_TIERS.PORTAL,
        },
        {
          queryKey: qk.marketplace('my-vouchers'),
          queryFn: async () => {
            const data = await rewardService.fetchMyVouchers()
            if (!Array.isArray(data)) throw new Error('Invalid vouchers payload')
            return data
          },
          ...QUERY_TIERS.PORTAL,
        },
        {
          queryKey: qk.marketplace('points-ledger'),
          queryFn: async () => {
            const data = await rewardService.fetchPointsLedger()
            if (!Array.isArray(data)) throw new Error('Invalid ledger payload')
            return data
          },
          ...QUERY_TIERS.PORTAL,
        },
        {
          queryKey: qk.marketplace('my-certificates'),
          queryFn: () => rewardService.fetchMyCertificates(),
          ...QUERY_TIERS.CATALOG,
        },
      ]
    case '/dashboard/tasks':
      return [
        { queryKey: qk.userMissions(), queryFn: () => missionService.fetchMissions(), ...QUERY_TIERS.PORTAL },
      ]
    case '/dashboard/community':
      return [
        {
          queryKey: qk.communityPosts('all'),
          queryFn: () => fetchCommunityPosts('all'),
          ...QUERY_TIERS.PORTAL,
        },
        { queryKey: qk.leaderboard(), queryFn: fetchLeaderboard, ...QUERY_TIERS.CATALOG },
      ]
    case '/dashboard/inbox':
      return [
        {
          queryKey: qk.inboxTrips('customer'),
          queryFn: fetchCustomerInboxTrips,
          ...QUERY_TIERS.VOLATILE,
        },
      ]
    case '/dashboard/profile':
      return [
        {
          queryKey: qk.userProfile(),
          queryFn: async () => {
            const data = await authService.getProfile()
            if (!data) throw new Error('Empty profile response')
            return data
          },
          ...QUERY_TIERS.PORTAL,
        },
        {
          queryKey: qk.userBadges(),
          queryFn: () => rewardService.fetchMyBadges(),
          ...QUERY_TIERS.CATALOG,
        },
      ]
    case '/vendor/dashboard':
      return [
        {
          queryKey: qk.vendorDashboard('3m'),
          queryFn: () => fetchVendorDashboard('3m'),
          ...QUERY_TIERS.PORTAL,
        },
      ]
    case '/vendor/bookings':
      return [
        {
          queryKey: qk.vendorBookings(),
          queryFn: fetchVendorBookings,
          ...QUERY_TIERS.PORTAL,
        },
        {
          queryKey: qk.vendorTours(),
          queryFn: fetchVendorTours,
          ...QUERY_TIERS.PORTAL,
        },
      ]
    case '/vendor/experiences':
      return [
        {
          queryKey: qk.vendorTours(),
          queryFn: fetchVendorTours,
          ...QUERY_TIERS.PORTAL,
        },
        {
          queryKey: qk.vendorGuides(),
          queryFn: fetchVendorGuides,
          ...QUERY_TIERS.PORTAL,
        },
      ]
    case '/vendor/inbox':
      return [
        {
          queryKey: qk.inboxTrips('vendor'),
          queryFn: fetchVendorInboxTrips,
          ...QUERY_TIERS.VOLATILE,
        },
      ]
    case '/vendor/profile':
      return [
        {
          queryKey: qk.vendorProfile(),
          queryFn: fetchVendorProfile,
          ...QUERY_TIERS.PORTAL,
        },
      ]
    case '/admin/dashboard': {
      const storedUser = readStoredUser()
      const storedRole = String(
        storedUser?.role ||
          (typeof localStorage !== 'undefined' ? localStorage.getItem('user_role') : '') ||
          ''
      ).toLowerCase()
      if (
        storedRole === 'staff' &&
        !hasStaffPermission(getStoredStaffPermissions(), storedRole, 'view_reports')
      ) {
        return []
      }
      return [
        {
          queryKey: qk.adminDashboard('3m'),
          queryFn: () => fetchAdminDashboard('3m'),
          ...QUERY_TIERS.PORTAL,
        },
      ]
    }
    case '/admin/fund-allocation':
      return [
        {
          queryKey: qk.adminFunds(),
          queryFn: async () => {
            const res = await api.get('/payments/conservation-funds/')
            if (res.data && Array.isArray(res.data.allocations)) return res.data
            throw new Error('Invalid conservation funds payload')
          },
          ...QUERY_TIERS.PORTAL,
        },
      ]
    case '/admin/vendors':
      return [
        {
          queryKey: qk.adminVendors({ status: 'pending_approval', search: '' }),
          queryFn: () => vendorApplicationService.getAll({ status: 'pending_approval', search: '' }),
          ...QUERY_TIERS.PORTAL,
        },
        {
          queryKey: qk.adminVendorStats(),
          queryFn: () => vendorApplicationService.getStats(),
          ...QUERY_TIERS.PORTAL,
        },
      ]
    case '/admin/tours':
      return [
        {
          queryKey: qk.adminTourQueue({ status: 'pending_approval', search: '', page: 1 }),
          queryFn: async () => {
            const data = await adminTourService.list({ status: 'pending_approval', search: '', page: 1 })
            if (data && Array.isArray(data.results)) return data
            throw new Error('Invalid admin tour queue payload')
          },
          ...QUERY_TIERS.PORTAL,
        },
      ]
    case '/admin/reviews':
      return [
        {
          queryKey: qk.adminReviews({ tab: 'all' }),
          queryFn: async () => {
            const res = await api.get('/tours/admin/customer-reviews/', { params: { tab: 'all' } })
            if (res.data?.data && typeof res.data.data === 'object') return res.data.data
            throw new Error('Invalid admin reviews payload')
          },
          ...QUERY_TIERS.PORTAL,
        },
      ]
    case '/admin/reports': {
      const range = getDefaultReportDateRange()
      return [
        {
          queryKey: qk.adminReports(range),
          queryFn: async () => {
            const res = await api.get('/payments/reports/revenue/', {
              params: { start_date: range.start, end_date: range.end },
            })
            if (res.data && typeof res.data === 'object' && res.data.gross_total !== undefined) {
              return res.data
            }
            throw new Error('Invalid revenue report payload')
          },
          ...QUERY_TIERS.PORTAL,
        },
      ]
    }
    case '/admin/payouts':
      return [
        {
          queryKey: qk.adminPayouts(),
          queryFn: async () => {
            const res = await api.get('/payments/payouts/')
            if (res.data && Array.isArray(res.data.pending_payouts)) return res.data
            throw new Error('Invalid payouts payload')
          },
          ...QUERY_TIERS.PORTAL,
        },
        {
          queryKey: qk.adminRefunds(),
          queryFn: async () => {
            const res = await api.get('/payments/refunds/')
            if (res.data && Array.isArray(res.data.results)) return res.data
            throw new Error('Invalid refunds payload')
          },
          ...QUERY_TIERS.PORTAL,
        },
      ]
    case '/admin/content':
      return [
        {
          queryKey: qk.adminContent('moderation', { status: 'all' }),
          queryFn: async () => {
            const res = await api.get('/cms-chatbot/community/admin/posts/', { params: { status: 'all' } })
            if (res.data?.status === 'success' && Array.isArray(res.data.data)) {
              return res.data.data
            }
            throw new Error('Invalid admin content moderation payload')
          },
          ...QUERY_TIERS.PORTAL,
        },
      ]
    case '/admin/campaigns':
      return [
        {
          queryKey: qk.adminCampaigns(),
          queryFn: async () => {
            const data = await flashSaleService.getAdminCampaigns()
            if (data && typeof data === 'object' && Array.isArray(data.campaigns)) return data
            throw new Error('Invalid admin campaigns payload')
          },
          ...QUERY_TIERS.PORTAL,
        },
      ]
    case '/admin/vouchers':
      return [
        {
          queryKey: qk.adminVouchers({ filterType: '' }),
          queryFn: async () => {
            const workspace = await rewardService.fetchAdminVoucherWorkspace('')
            if (workspace && typeof workspace === 'object' && Array.isArray(workspace.results)) return workspace
            throw new Error('Invalid admin vouchers payload')
          },
          ...QUERY_TIERS.PORTAL,
        },
      ]
    case '/admin/missions/review':
      return [
        {
          queryKey: qk.adminMissions(),
          queryFn: fetchAdminMissionsBundle,
          ...QUERY_TIERS.PORTAL,
        },
      ]
    case '/admin/users':
      return [
        {
          queryKey: qk.adminUsers('customer'),
          queryFn: async () => {
            const res = await api.get('/accounts/users/', { params: { role: 'customer' } })
            if (res.data && Array.isArray(res.data.results)) return res.data
            throw new Error('Invalid admin users payload')
          },
          ...QUERY_TIERS.PORTAL,
        },
      ]
    case '/staff/dashboard':
      return [
        {
          queryKey: qk.staffStats(),
          queryFn: async () => {
            const res = await api.get('/challenging/staff/dashboard-stats/')
            if (res.data?.data && typeof res.data.data === 'object') return res.data.data
            throw new Error('Invalid staff stats payload')
          },
          ...QUERY_TIERS.PORTAL,
        },
      ]
    default:
      return []
  }
}

export function prefetchPortalRoute(pathname, queryClient = appQueryClient) {
  const normalized = normalizePathname(pathname)
  const canonical = ROUTE_ALIASES[normalized] || normalized

  const chunkLoader = CHUNK_LOADERS[canonical]
  if (chunkLoader && !prefetchedChunks.has(canonical)) {
    prefetchedChunks.add(canonical)
    chunkLoader().catch(() => prefetchedChunks.delete(canonical))
  }

  if (!queryClient || typeof queryClient.prefetchQuery !== 'function') return

  const specs = getQuerySpecs(canonical)
  for (const spec of specs) {
    queryClient.prefetchQuery(spec).catch(() => {})
  }
}
