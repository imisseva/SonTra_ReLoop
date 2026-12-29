/**
 * Hệ thống huy hiệu & cấp độ thành tích cho Chứng nhận điện tử Sơn Trà ReLoop.
 * Mọi trạng thái, số điểm, cân nặng và ngày cấp đều được suy diễn trực tiếp
 * từ dữ liệu thật do API chứng nhận trả về (không hardcode chứng nhận giả).
 */

export const ACTIVITY_BADGE_CATALOG = [
  {
    id: 'plastic_cleanup',
    label: 'Thu gom rác nhựa',
    badgeTitle: 'Chiến Binh Xanh',
    badgeSubtitle: 'ECO CLEANUP HERO',
    shortDesc: 'Thu gom, phân loại rác tại bãi biển và đường mòn Sơn Trà',
    primaryColor: '#1B5E3A',
    accentColor: '#2E7D32',
    mintBg: '#E7F4EC',
    ribbonColor: '#C89B3C',
    congratulations: 'Chúc mừng bạn đã chung tay làm sạch thiên nhiên bán đảo Sơn Trà!',
    thankYouMessage:
      'Mỗi hành động thu gom rác nhỏ bé đều giúp giữ vững hệ sinh thái biển và rừng xanh bền vững.',
    encouragingMotto: 'Giữ gìn Sơn Trà sạch đẹp cho thế hệ mai sau.',
  },
  {
    id: 'green_trekking',
    label: 'Trekking xanh',
    badgeTitle: 'Green Explorer',
    badgeSubtitle: 'GREEN EXPLORER',
    shortDesc: 'Chinh phục cung đường sinh thái có trách nhiệm cùng hướng dẫn viên',
    primaryColor: '#18543B',
    accentColor: '#2D6F4E',
    mintBg: '#E5F3EC',
    ribbonColor: '#D4A843',
    congratulations: 'Chúc mừng bạn đã hoàn thành hành trình Trekking Xanh đầy cảm hứng!',
    thankYouMessage:
      'Cảm ơn bạn đã chọn bước chân không để lại rác, tôn trọng cảnh quan thiên nhiên Sơn Trà.',
    encouragingMotto: 'Đi để yêu thiên nhiên, về để gìn giữ màu xanh.',
  },
  {
    id: 'forest_guard',
    label: 'Bảo vệ rừng',
    badgeTitle: 'Người Gác Rừng',
    badgeSubtitle: 'FOREST GUARDIAN',
    shortDesc: 'Đóng góp bảo tồn rừng nguyên sinh và loài Voọc chà vá chân nâu',
    primaryColor: '#20512E',
    accentColor: '#487A3F',
    mintBg: '#EAF4E4',
    ribbonColor: '#B88B2E',
    congratulations: 'Vinh danh bạn vì đóng góp quý báu cho công tác bảo vệ rừng Sơn Trà!',
    thankYouMessage:
      'Sự đồng hành của bạn là lá chắn xanh giúp bảo tồn mái nhà của đa dạng sinh học quý hiếm.',
    encouragingMotto: 'Bảo vệ rừng là bảo vệ hơi thở của thành phố.',
  },
  {
    id: 'green_quest',
    label: 'Green Quest',
    badgeTitle: 'Green Explorer',
    badgeSubtitle: 'GREEN QUEST',
    shortDesc: 'Hoàn thành nhiệm vụ xanh, thử thách tương tác và tích lũy RE-Points',
    primaryColor: '#1B5E3A',
    accentColor: '#356B55',
    mintBg: '#E7F4EC',
    ribbonColor: '#C89B3C',
    congratulations: 'Chúc mừng bạn đã chinh phục thành công thử thách Green Quest Sơn Trà!',
    thankYouMessage:
      'Cảm ơn bạn đã lan tỏa lối sống xanh bền vững và tích cực tham gia cộng đồng ReLoop.',
    encouragingMotto: 'Tiếp tục sưu tầm huy hiệu và lan tỏa năng lượng xanh.',
  },
];

const CATALOG_MAP = Object.fromEntries(
  ACTIVITY_BADGE_CATALOG.map((item) => [item.id, item])
);

export function classifyActivityBadge(cert) {
  const haystack = [
    cert?.challenge_title,
    cert?.badge_name,
    cert?.tour_title,
    cert?.mission_type,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  const trashKg = Number(cert?.trash_kg || 0);
  if (
    trashKg > 0 ||
    /(rác|rac|nhựa|nhua|thu gom|dọn|don|cleanup|clean-up|waste|trash|eco_action)/.test(haystack)
  ) {
    return CATALOG_MAP.plastic_cleanup;
  }

  if (/(rừng|rung|voọc|vooc|bảo vệ|bao ve|bảo tồn|bao ton|cây|cay|forest|conservation|tree)/.test(haystack)) {
    return CATALOG_MAP.forest_guard;
  }

  if (/(trek|đỉnh|dinh|bàn cờ|ban co|bãi|bai|mũi|mui|sup|tuyến|tuyen|check_in|check-in|gps|hành trình|hanh trinh)/.test(haystack)) {
    return CATALOG_MAP.green_trekking;
  }

  return CATALOG_MAP.green_quest;
}

export function resolveAchievementTier(cert) {
  const points = Number(cert?.reward_points || 0);
  const trashKg = Number(cert?.trash_kg || 0);

  if (points >= 300 || trashKg >= 5) {
    return {
      key: 'emerald',
      label: 'Kim Cương Xanh',
      englishLabel: 'EMERALD LEGEND',
      stars: 4,
      color: '#136143',
      goldColor: '#D4AF37',
    };
  }
  if (points >= 150 || trashKg >= 2) {
    return {
      key: 'gold',
      label: 'Vàng Bảo Tồn',
      englishLabel: 'GOLD GUARDIAN',
      stars: 3,
      color: '#8D6719',
      goldColor: '#C89B3C',
    };
  }
  if (points >= 80 || trashKg >= 0.5) {
    return {
      key: 'silver',
      label: 'Bạc Tiên Phong',
      englishLabel: 'SILVER EXPLORER',
      stars: 2,
      color: '#2D6A4F',
      goldColor: '#C8A96A',
    };
  }
  return {
    key: 'starter',
    label: 'Khởi Hành Xanh',
    englishLabel: 'GREEN EXPLORER',
    stars: 1,
    color: '#356B55',
    goldColor: '#B89B5E',
  };
}

export function resolveCertificateMeta(cert) {
  const category = classifyActivityBadge(cert);
  const tier = resolveAchievementTier(cert);
  const displayBadgeTitle = cert?.badge_name?.trim() || category.badgeTitle;

  return {
    category,
    tier,
    displayBadgeTitle,
    congratulations: category.congratulations,
    thankYouMessage: category.thankYouMessage,
    encouragingMotto: category.encouragingMotto,
  };
}

export function buildBadgeCollectionProgress(certificates = []) {
  const safeList = Array.isArray(certificates) ? certificates : [];
  const counts = {};
  const pointsByCat = {};

  for (const cert of safeList) {
    const cat = classifyActivityBadge(cert);
    counts[cat.id] = (counts[cat.id] || 0) + 1;
    pointsByCat[cat.id] = (pointsByCat[cat.id] || 0) + Number(cert?.reward_points || 0);
  }

  return ACTIVITY_BADGE_CATALOG.map((item) => {
    const count = counts[item.id] || 0;
    return {
      ...item,
      count,
      unlocked: count > 0,
      totalPoints: pointsByCat[item.id] || 0,
    };
  });
}
