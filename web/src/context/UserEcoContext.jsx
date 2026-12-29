import React, { createContext, useContext, useEffect, useCallback, useMemo } from 'react';
import authService from '../features/auth/api/authService';
import missionService from '../services/missionService';
import { appQueryClient, useSyncedQueryState } from '../lib/queryClient';
import { QUERY_TIERS, qk } from '../lib/queryKeys';

const UserEcoContext = createContext(null);

function normalizeUser(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const name = raw.name || raw.email?.split('@')[0] || 'Du khách Sơn Trà';
  const initials =
    raw.avatarText ||
    name
      .split(' ')
      .filter(Boolean)
      .map((n) => n[0])
      .slice(-2)
      .join('')
      .toUpperCase() ||
    'ST';
  return {
    ...raw,
    name,
    avatarText: initials,
    avatarUrl: raw.avatarUrl ?? raw.avatar_url ?? '',
  };
}

function readStoredUser() {
  try {
    const saved = localStorage.getItem('user_info');
    return saved ? normalizeUser(JSON.parse(saved)) : null;
  } catch {
    return null;
  }
}

function readStoredEcoStats(fallbackPoints = 0) {
  try {
    const saved = localStorage.getItem('user_eco_stats');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (typeof parsed.points === 'number' && parsed.points >= 0) {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  return {
    points: fallbackPoints || 0,
    totalKm: 0,
    totalTrashKg: 0,
    rank: '—',
    rankNumber: null,
  };
}

function persistEcoStatsSafe(stats) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('user_eco_stats', JSON.stringify(stats));
    }
  } catch {
    // ignore storage errors
  }
}

export function UserEcoProvider({ children }) {
  // Clear legacy mock localStorage keys
  useEffect(() => {
    try {
      localStorage.removeItem('user_eco_tasks');
      localStorage.removeItem('user_eco_points');
      localStorage.removeItem('sontra_vendor_applications');
    } catch {
      // ignore storage errors
    }
  }, []);

  // 1. User Profile (SWR via TanStack Query, seeded from localStorage)
  const [rawUser, setRawUser, profileQuery] = useSyncedQueryState(
    {
      queryKey: qk.userProfile(),
      queryFn: async () => {
        const profileData = await authService.getProfile();
        if (!profileData) throw new Error('Empty profile response');
        return profileData;
      },
      ...QUERY_TIERS.PORTAL,
    },
    readStoredUser
  );

  const user = useMemo(() => normalizeUser(rawUser), [rawUser]);

  // 2. Eco Stats (SWR via TanStack Query, seeded from localStorage)
  const [ecoStats, setEcoStats, ecoStatsQuery] = useSyncedQueryState(
    {
      queryKey: qk.userEcoStats(),
      queryFn: async () => {
        const statsData = await missionService.fetchUserEcoStats();
        if (!statsData) throw new Error('Empty eco stats response');
        const freshStats = {
          points: statsData.points ?? 0,
          totalKm: statsData.total_km ?? 0,
          totalTrashKg: statsData.total_trash_kg ?? 0,
          rank: statsData.rank || '—',
          rankNumber: statsData.rank_number || null,
        };
        try {
          localStorage.setItem('user_eco_stats', JSON.stringify(freshStats));
        } catch {
          // ignore storage errors
        }
        return freshStats;
      },
      ...QUERY_TIERS.PORTAL,
    },
    () => readStoredEcoStats(readStoredUser()?.total_eco_points || 0)
  );

  // 3. Missions / Tasks (SWR via TanStack Query)
  const [tasks, setTasks, tasksQuery] = useSyncedQueryState(
    {
      queryKey: qk.userMissions(),
      queryFn: () => missionService.fetchMissions(),
      ...QUERY_TIERS.PORTAL,
    },
    []
  );

  const hasCachedEco =
    profileQuery.data !== undefined ||
    ecoStatsQuery.data !== undefined ||
    tasksQuery.data !== undefined;
  const isLoadingEco =
    !hasCachedEco &&
    (profileQuery.isPending || ecoStatsQuery.isPending || tasksQuery.isPending);

  useEffect(() => {
    if (
      ecoStatsQuery.data === undefined &&
      ecoStatsQuery.isError &&
      user?.total_eco_points !== undefined
    ) {
      setEcoStats((prev) => ({
        ...prev,
        points: user.total_eco_points,
      }));
    }
  }, [ecoStatsQuery.data, ecoStatsQuery.isError, user?.total_eco_points, setEcoStats]);

  // Refetch without resetting isLoadingEco to true when cached data exists
  const refreshEcoData = useCallback(async () => {
    await Promise.allSettled([
      profileQuery.refetch(),
      ecoStatsQuery.refetch(),
      tasksQuery.refetch(),
    ]);
  }, [profileQuery.refetch, ecoStatsQuery.refetch, tasksQuery.refetch]);

  useEffect(() => {
    const handleProfileUpdate = (e) => {
      const updatedUser = e.detail;
      if (updatedUser) {
        setRawUser((prev) => normalizeUser({ ...prev, ...updatedUser }));
      }
    };

    window.addEventListener('user_profile_updated', handleProfileUpdate);
    return () => window.removeEventListener('user_profile_updated', handleProfileUpdate);
  }, [setRawUser]);

  // Actions that update state & persist
  const updatePoints = useCallback((newPoints) => {
    setEcoStats(prev => {
      const updated = { ...prev, points: newPoints };
      persistEcoStatsSafe(updated);
      return updated;
    });
    setRawUser(prev => prev ? { ...prev, total_eco_points: newPoints } : prev);
  }, [setEcoStats, setRawUser]);

  const addPoints = useCallback((amount) => {
    setEcoStats(prev => {
      const updated = { ...prev, points: prev.points + amount };
      persistEcoStatsSafe(updated);
      return updated;
    });
  }, [setEcoStats]);

  const deductPoints = useCallback((amount) => {
    setEcoStats(prev => {
      const updated = { ...prev, points: Math.max(0, prev.points - amount) };
      persistEcoStatsSafe(updated);
      return updated;
    });
  }, [setEcoStats]);

  // Complete mission via Backend DRF API
  const completeTask = useCallback(async (taskId, evidence = {}) => {
    try {
      const res = await missionService.completeMission(taskId, evidence);
      if (res.success) {
        const { new_total_points, message, status, task, certificate_code } = res.data;
        const nextStatus = status || task?.status || 'completed';
        
        // Update Points everywhere
        if (typeof new_total_points === 'number') updatePoints(new_total_points);

        // Update Task locally
        setTasks(prev => prev.map(t => {
          if (t.id === taskId) {
            return {
              ...t,
              status: nextStatus,
              progress: task?.progress ?? (nextStatus === 'completed' ? 100 : 50),
              completedDate: nextStatus === 'completed' ? new Date().toLocaleDateString('vi-VN') : null,
            };
          }
          return t;
        }));

        if (appQueryClient) {
          void appQueryClient.invalidateQueries({ queryKey: qk.userCertificates() });
          void appQueryClient.invalidateQueries({ queryKey: qk.marketplace('my-certificates') });
          void appQueryClient.invalidateQueries({ queryKey: qk.userBadges() });
        }

        return { success: true, message, new_total_points, status: nextStatus, certificate_code };
      }
      return { success: false, error: res.error };
    } catch (e) {
      return { success: false, error: "Lỗi kết nối máy chủ khi hoàn thành nhiệm vụ." };
    }
  }, [updatePoints, setTasks]);

  const completedTasksCount = Array.isArray(tasks)
    ? tasks.filter(t => t?.status === 'completed').length
    : 0;
  const totalTasksCount = Array.isArray(tasks) ? tasks.length : 0;

  const updateUser = useCallback((nextOrUpdater) => {
    setRawUser((prev) => {
      const next = typeof nextOrUpdater === 'function' ? nextOrUpdater(prev) : nextOrUpdater;
      if (!next || typeof next !== 'object') return next;
      return normalizeUser({ ...prev, ...next });
    });
  }, [setRawUser]);

  return (
    <UserEcoContext.Provider
      value={{
        user,
        setUser: updateUser,
        ecoStats,
        setEcoStats,
        points: ecoStats.points,
        totalKm: ecoStats.totalKm,
        totalTrashKg: ecoStats.totalTrashKg,
        rank: ecoStats.rank,
        rankNumber: ecoStats.rankNumber,
        tasks,
        setTasks,
        completedTasksCount,
        totalTasksCount,
        isLoadingEco,
        refreshEcoData,
        updatePoints,
        addPoints,
        deductPoints,
        completeTask
      }}
    >
      {children}
    </UserEcoContext.Provider>
  );
}

export function useUserEco() {
  const context = useContext(UserEcoContext);
  if (!context) {
    return {
      user: null,
      ecoStats: { points: 0, totalKm: 0, totalTrashKg: 0, rank: '—', rankNumber: null },
      points: 0,
      totalKm: 0,
      totalTrashKg: 0,
      rank: '—',
      rankNumber: null,
      tasks: [],
      completedTasksCount: 0,
      totalTasksCount: 0,
      isLoadingEco: false,
      refreshEcoData: () => {},
      updatePoints: () => {},
      addPoints: () => {},
      deductPoints: () => {},
      completeTask: async () => ({ success: false })
    };
  }
  return context;
}
