import { api } from '../lib/axios';

const ACTIVE_SESSION_TTL_MS = 10000;
let activeSessionCache = null;
let activeSessionCachedAt = 0;
let activeSessionInflight = null;
let activeSessionsListCache = null;
let activeSessionsListCachedAt = 0;
let activeSessionsListInflight = null;

export function invalidateActiveSessionCache() {
  activeSessionCache = null;
  activeSessionCachedAt = 0;
  activeSessionsListCache = null;
  activeSessionsListCachedAt = 0;
}

const flashSaleService = {
  // Lấy phiên Flash Sale đang chạy hoặc sắp mở phục vụ Du khách (dedup + cache ngắn)
  getActiveSession: async ({ force = false, includeSessions = false } = {}) => {
    if (includeSessions) {
      if (
        !force &&
        activeSessionsListCache !== null &&
        Date.now() - activeSessionsListCachedAt < ACTIVE_SESSION_TTL_MS
      ) {
        return activeSessionsListCache;
      }
      if (activeSessionsListInflight) return activeSessionsListInflight;

      activeSessionsListInflight = api
        .get('/flash-sales/active-session/?include_sessions=true')
        .then((res) => {
          const data = res.data?.data || null;
          activeSessionsListCache = data;
          activeSessionsListCachedAt = Date.now();
          return data;
        })
        .finally(() => {
          activeSessionsListInflight = null;
        });
      return activeSessionsListInflight;
    }

    if (!force && activeSessionCache !== null && Date.now() - activeSessionCachedAt < ACTIVE_SESSION_TTL_MS) {
      return activeSessionCache;
    }
    if (activeSessionInflight) return activeSessionInflight;

    activeSessionInflight = api
      .get('/flash-sales/active-session/')
      .then((res) => {
        const data = res.data?.data || null;
        activeSessionCache = data;
        activeSessionCachedAt = Date.now();
        return data;
      })
      .finally(() => {
        activeSessionInflight = null;
      });
    return activeSessionInflight;
  },

  // BQL xem toàn bộ chiến dịch, phiên và chỉ số tổng quan
  getAdminCampaigns: async () => {
    const res = await api.get('/flash-sales/admin/campaigns/');
    return res.data?.data || null;
  },

  // BQL tạo chiến dịch mới
  createCampaign: async (payload) => {
    const res = await api.post('/flash-sales/admin/campaigns/', payload);
    invalidateActiveSessionCache();
    return res.data;
  },

  // BQL tạo phiên giờ vàng mới
  createSession: async (payload) => {
    const res = await api.post('/flash-sales/admin/sessions/', payload);
    invalidateActiveSessionCache();
    return res.data;
  },

  updateCampaignStatus: async (campaignId, status) => {
    const res = await api.patch(`/flash-sales/admin/campaigns/${campaignId}/status/`, { status });
    invalidateActiveSessionCache();
    return res.data;
  },

  // Vendor / BQL nộp tour tham gia phiên giờ vàng
  registerTourItem: async (payload) => {
    const res = await api.post('/flash-sales/vendor/register-item/', payload);
    invalidateActiveSessionCache();
    return res.data;
  },

  getVendorRegistrations: async () => {
    const res = await api.get('/flash-sales/vendor/registrations/');
    return res.data?.data || { sessions: [], registrations: [] };
  },

  // BQL duyệt hoặc từ chối tour tham gia
  reviewItem: async (itemId, action) => {
    const res = await api.patch(`/flash-sales/admin/items/${itemId}/review/`, { action });
    invalidateActiveSessionCache();
    return res.data;
  }
};

export default flashSaleService;

