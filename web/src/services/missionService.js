import api from '../lib/axios';

export const missionService = {
  /**
   * Fetch all active missions & challenges from database with user completion status.
   */
  async fetchMissions() {
    const response = await api.get('/challenging/missions/');
    if (!Array.isArray(response.data?.results)) {
      throw new Error('Dữ liệu danh sách nhiệm vụ không hợp lệ.');
    }
    return response.data.results;
  },

  /**
   * Complete a mission atomically in database and receive RE-Points.
   */
  async completeMission(missionId, evidence = {}) {
    try {
      const formData = new FormData();
      Object.entries(evidence).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== "") formData.append(key, value);
      });
      const response = await api.post(`/challenging/missions/${missionId}/complete/`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 30000,
      });
      return {
        success: true,
        data: response.data,
      };
    } catch (error) {
      const errorMessage =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Không thể hoàn thành nhiệm vụ lúc này.";
      return {
        success: false,
        error: errorMessage,
      };
    }
  },

  /**
   * Fetch real user eco stats (points, km, trash kg, rank) directly from database.
   */
  async fetchUserEcoStats() {
    try {
      const response = await api.get('/gamification/stats/');
      return response.data;
    } catch (error) {
      console.warn("Backend eco stats unreachable:", error);
      return null;
    }
  },
};

export default missionService;

