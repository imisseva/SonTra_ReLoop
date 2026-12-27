export const STAFF_PERMISSION_CATALOG = [
  { id: 'scan_waste', label: 'Cân rác & duyệt minh chứng Eco-Trash' },
  { id: 'view_incidents', label: 'Tiếp nhận và xử lý báo cáo sự cố thực địa' },
  { id: 'moderate_posts', label: 'Duyệt bài cộng đồng & đăng tin tức/sự kiện' },
  { id: 'manage_flash_sales', label: 'Tạo & quản lý Chiến dịch Giờ vàng Flash Sale' },
  { id: 'manage_vouchers', label: 'Quản lý Voucher ưu đãi' },
]

export const STAFF_PRESETS = {
  station: {
    id: 'station',
    label: 'Mẫu 1: Nhân viên cân rác',
    department: 'Đội kiểm lâm Sơn Trà',
    position: 'Nhân viên trạm cân rác',
    permissions: ['scan_waste', 'view_incidents'],
  },
  collaborator: {
    id: 'collaborator',
    label: 'Mẫu 2: Cộng tác viên (Duyệt bài & Giờ vàng)',
    department: 'Tổ truyền thông & Vận hành',
    position: 'Cộng tác viên nội dung & Flash Sale',
    permissions: ['moderate_posts', 'manage_flash_sales', 'manage_vouchers'],
  },
}

export function getStoredStaffPermissions() {
  if (typeof localStorage === 'undefined') return null
  try {
    const user = JSON.parse(localStorage.getItem('user_info') || 'null')
    if (Array.isArray(user?.staff_permissions)) {
      return user.staff_permissions.map(String)
    }
    return null
  } catch {
    return null
  }
}

export function hasStaffPermission(perms, role, ...required) {
  const normalizedRole = String(role || '').toLowerCase()
  if (normalizedRole === 'system_admin') return true
  if (normalizedRole !== 'staff') return false
  if (required.length === 0) return true
  if (perms === null || perms === undefined) return true
  return perms.includes('*') || required.some((perm) => perms.includes(perm))
}

export function isCollaboratorStaff(perms, role) {
  const normalizedRole = String(role || '').toLowerCase()
  if (normalizedRole !== 'staff') return false
  if (!Array.isArray(perms) || perms.includes('*')) return false
  if (perms.includes('scan_waste')) return false
  return hasStaffPermission(perms, role, 'moderate_posts', 'manage_flash_sales', 'manage_vouchers')
}

export function getHomePathForStaff(perms, role) {
  const normalizedRole = String(role || '').toLowerCase()
  if (normalizedRole === 'system_admin') return '/admin/dashboard'
  if (normalizedRole !== 'staff') return '/dashboard/home'
  if (isCollaboratorStaff(perms, role)) return '/admin/dashboard'
  if (
    Array.isArray(perms) &&
    !perms.includes('*') &&
    !perms.includes('scan_waste') &&
    !perms.includes('view_incidents') &&
    hasStaffPermission(perms, role, 'view_reports')
  ) {
    return '/admin/dashboard'
  }
  return '/staff/dashboard'
}

export function canAccessAdminRoute(pathname, search = '', perms = null, role = '') {
  const normalizedRole = String(role || '').toLowerCase()
  if (normalizedRole === 'system_admin') return true
  if (normalizedRole !== 'staff') return false
  if (pathname === '/admin/payouts' || pathname === '/admin/users') return false
  if (pathname === '/staff/dashboard') {
    return hasStaffPermission(perms, role, 'scan_waste', 'view_incidents')
  }
  if (perms === null || perms === undefined) return true

  if (pathname === '/admin/missions/review') {
    return hasStaffPermission(perms, role, 'scan_waste')
  }
  if (pathname === '/admin/incidents') {
    return hasStaffPermission(perms, role, 'view_incidents')
  }
  if (pathname === '/admin/content') {
    const tab = new URLSearchParams(search || '').get('tab')
    if (tab === 'incidents') return hasStaffPermission(perms, role, 'view_incidents')
    if (tab === 'moderation' || tab === 'alerts' || tab === 'campaigns') {
      return hasStaffPermission(perms, role, 'moderate_posts')
    }
    return hasStaffPermission(perms, role, 'moderate_posts', 'view_incidents')
  }
  if (pathname === '/admin/campaigns') {
    return hasStaffPermission(perms, role, 'manage_flash_sales')
  }
  if (pathname === '/admin/vouchers') {
    return hasStaffPermission(perms, role, 'manage_vouchers')
  }
  if (pathname === '/admin/vendors') {
    return hasStaffPermission(perms, role, 'manage_vendors')
  }
  if (pathname === '/admin/tours') {
    return hasStaffPermission(perms, role, 'manage_tours')
  }
  if (pathname === '/admin/reviews') {
    return hasStaffPermission(perms, role, 'manage_reviews')
  }
  if (pathname === '/admin/dashboard') {
    return hasStaffPermission(
      perms,
      role,
      'view_reports',
      'moderate_posts',
      'manage_flash_sales',
      'manage_vouchers'
    )
  }
  if (
    pathname === '/admin/fund-allocation' ||
    pathname === '/admin/reports'
  ) {
    return hasStaffPermission(perms, role, 'view_reports')
  }
  if (pathname === '/admin/assistant') {
    return true
  }
  return false
}
