import api from '../lib/axios';

export const rewardService = {
  /**
   * Fetch all active vouchers and eco-gifts available for redemption.
   */
  async fetchRewards() {
    try {
      const response = await api.get('/gamification/rewards/');
      return response.data?.results || [];
    } catch (error) {
      console.warn("Backend rewards unreachable, using fallback:", error);
      return null;
    }
  },

  /**
   * Redeem a reward (voucher or gift) atomically in database.
   * Deducts user points, issues a UserVoucher, and writes to PointsLedger.
   */
  async redeemReward(voucherId) {
    try {
      const response = await api.post('/gamification/rewards/redeem/', {
        voucher_id: voucherId,
      });
      return {
        success: true,
        data: response.data,
      };
    } catch (error) {
      const errorMessage =
        error.response?.data?.error ||
        error.response?.data?.voucher_id ||
        error.response?.data?.detail ||
        "Đổi thưởng không thành công. Vui lòng thử lại sau.";
      return {
        success: false,
        error: typeof errorMessage === 'object' ? JSON.stringify(errorMessage) : errorMessage,
      };
    }
  },

  /**
   * Fetch all vouchers and gift redemption cards owned by the authenticated user.
   */
  async fetchMyVouchers() {
    try {
      const response = await api.get('/gamification/my-vouchers/');
      return response.data?.results || [];
    } catch (error) {
      console.warn("Backend my-vouchers unreachable, using fallback:", error);
      return null;
    }
  },

  /**
   * Fetch the user's transparent points activity ledger timeline.
   */
  async fetchPointsLedger() {
    try {
      const response = await api.get('/gamification/points-ledger/');
      return response.data?.results || [];
    } catch (error) {
      console.warn("Backend points-ledger unreachable, using fallback:", error);
      return null;
    }
  },

  async fetchMyBadges() {
    const response = await api.get('/gamification/my-badges/');
    if (!Array.isArray(response.data?.results)) {
      throw new Error('Dữ liệu danh sách huy hiệu không hợp lệ.');
    }
    return response.data.results;
  },

  async fetchMyCertificates() {
    const response = await api.get('/gamification/my-certificates/');
    if (!Array.isArray(response.data?.results)) {
      throw new Error('Dữ liệu danh sách chứng nhận không hợp lệ.');
    }
    return response.data.results;
  },

  async verifyCertificate(code) {
    const response = await api.get(`/gamification/certificates/verify/${encodeURIComponent(code)}/`);
    return response.data;
  },

  async fetchAdminVouchers(rewardType = '') {
    const params = rewardType ? { reward_type: rewardType } : {};
    const response = await api.get('/gamification/admin/vouchers/', { params });
    if (!Array.isArray(response.data?.results)) {
      throw new Error('Dữ liệu danh sách voucher không hợp lệ.');
    }
    return response.data.results;
  },

  async fetchAdminVoucherWorkspace(rewardType = '') {
    const params = rewardType ? { reward_type: rewardType } : {};
    const response = await api.get('/gamification/admin/vouchers/', { params });
    if (!Array.isArray(response.data?.results)) {
      throw new Error('Dữ liệu danh sách voucher không hợp lệ.');
    }
    return {
      results: response.data.results,
      policy: response.data?.policy || null,
      tours: Array.isArray(response.data?.tours) ? response.data.tours : [],
    };
  },

  async createAdminVoucher(payload) {
    const response = await api.post('/gamification/admin/vouchers/', payload);
    return response.data;
  },

  async updateAdminVoucher(id, payload) {
    const response = await api.patch(`/gamification/admin/vouchers/${id}/`, payload);
    return response.data;
  },

  async deleteAdminVoucher(id) {
    const response = await api.delete(`/gamification/admin/vouchers/${id}/`);
    return response.data;
  },

  async runWinbackCampaign(inactiveDays = 60) {
    const response = await api.post('/gamification/admin/vouchers/run-winback/', {
      inactive_days: inactiveDays,
    });
    return response.data;
  },
};

export default rewardService;

