import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import "../../../styles/trip-chat.css";
import {
  AlertCircle,
  ArrowLeft,
  Award,
  BadgeCheck,
  Building2,
  CalendarDays,
  CheckCheck,
  ChevronRight,
  Clock,
  Compass,
  ExternalLink,
  FileText,
  Languages,
  Leaf,
  Loader2,
  Mail,
  MapPin,
  Menu,
  MessageSquare,
  PanelRightClose,
  PanelRightOpen,
  Paperclip,
  Phone,
  Pin,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  Star,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { api } from "../../../lib/axios";
import { useSyncedQueryState } from "../../../lib/queryClient";
import { QUERY_TIERS, qk } from "../../../lib/queryKeys";
import { useUserEco } from "../../../context/UserEcoContext";
import { usePageTitle } from "../../../context/PageTitleContext";
import {
  resolveMediaUrl,
  uploadImageToSupabase,
  validateImageFile,
} from "../../../utils/imageUpload";
import SystemWelcomeCard, { isSystemWelcomeMessage } from "../components/SystemWelcomeCard";

const SEEN_STORAGE_KEY = "sr_trip_chat_seen_v1";

const normalizeDateParam = (raw) => {
  if (!raw || typeof raw !== "string") return "";
  const trimmed = raw.trim();
  const dmy = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  return trimmed;
};

const getLocalTodayIso = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const formatTripDate = (trip, detail = null) => {
  const formatted =
    detail?.date_formatted ||
    trip?.date_formatted ||
    trip?.scheduled_date_formatted;
  if (formatted) return formatted;
  const raw = trip?.scheduled_date || "";
  const ymd = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return ymd ? `${ymd[3]}/${ymd[2]}/${ymd[1]}` : raw;
};

const formatTripCode = (trip) => {
  if (!trip) return "";
  if (trip.order_code) return String(trip.order_code).startsWith("#") ? trip.order_code : `#${trip.order_code}`;
  if (!trip.tour_id) return "";
  const tourPart = String(trip.tour_id).padStart(2, "0");
  const raw = trip?.scheduled_date || "";
  const ymd = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const datePart = ymd ? `${ymd[3]}${ymd[2]}` : "";
  return datePart ? `#ST${tourPart}-${datePart}` : `#ST${tourPart}`;
};

const getTripKey = (trip) => (trip ? `${trip.tour_id}_${trip.scheduled_date}` : "");

const getTripStatus = (trip) => {
  const today = getLocalTodayIso();
  const raw = String(trip?.scheduled_date || "").slice(0, 10);
  if (trip?.is_today || (raw && raw === today)) {
    return { key: "ongoing", label: "Đang diễn ra", className: "is-ongoing" };
  }
  if (raw && raw > today) {
    return { key: "upcoming", label: "Sắp khởi hành", className: "is-upcoming" };
  }
  return { key: "ended", label: "Đã kết thúc", className: "is-ended" };
};

const getLastMessageSignature = (trip) => {
  const lm = trip?.last_message;
  if (!lm) return "";
  return `${lm.time_formatted || ""}|${lm.sender_name || ""}|${lm.content || ""}`;
};

const readSeenMap = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(SEEN_STORAGE_KEY) || "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
};

const writeSeenMap = (map) => {
  try {
    localStorage.setItem(SEEN_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore quota/storage errors
  }
};

const formatDateKeyFromIso = (isoStr) => {
  if (!isoStr) return getLocalTodayIso();
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return getLocalTodayIso();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const formatDateDividerLabel = (dateKey) => {
  const today = getLocalTodayIso();
  if (dateKey === today) return "Hôm nay";
  const now = new Date();
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const yKey = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, "0")}-${String(yesterday.getDate()).padStart(2, "0")}`;
  if (dateKey === yKey) return "Hôm qua";
  const m = String(dateKey || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : dateKey;
};

const isImageAttachmentUrl = (url, messageType) => {
  if (!url) return false;
  if (messageType === "image") return true;
  if (String(url).startsWith("data:image/")) return true;
  return /\.(png|jpe?g|webp|gif|avif)(\?.*)?$/i.test(String(url));
};

const resizeImageToDataUrl = (file, maxDimension = 1024, quality = 0.82) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Không thể đọc tệp ảnh."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Định dạng ảnh không hợp lệ."));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          const ratio = Math.min(maxDimension / width, maxDimension / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

const FITNESS_LABELS = {
  beginner: "Mới bắt đầu",
  easy: "Cơ bản",
  moderate: "Trung bình",
  intermediate: "Khá tốt",
  advanced: "Nâng cao",
  experienced: "Có kinh nghiệm",
  athlete: "Thể lực cao",
};

const getInitials = (name, fallback = "ST") =>
  (name || "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("") || fallback;

function SonTraChatIllustration({ className = "tc-empty-illustration" }) {
  return (
    <svg
      viewBox="0 0 260 164"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Soft sky halo */}
      <ellipse cx="130" cy="144" rx="108" ry="12" fill="#EBF3EF" />
      <circle cx="130" cy="76" r="58" fill="#EBF3EF" />
      {/* Sun */}
      <circle cx="174" cy="48" r="14" fill="#FBEAC7" />
      {/* Distant mountain ridge */}
      <path
        d="M42 128L88 72L118 102L152 60L218 128H42Z"
        fill="#CFE2D8"
      />
      {/* Foreground Son Tra hills */}
      <path
        d="M28 134C54 106 86 98 118 114C150 130 184 96 232 122V138H28V134Z"
        fill="#356B55"
        fillOpacity="0.88"
      />
      {/* Winding trail */}
      <path
        d="M116 138C122 126 144 126 140 112C136 100 116 102 122 88"
        stroke="#F7F8F5"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="4 5"
      />
      {/* Left chat bubble */}
      <rect x="44" y="54" width="66" height="36" rx="12" fill="#FFFFFF" stroke="#C5DDD2" strokeWidth="1.5" />
      <path d="M56 90L52 98L66 90H56Z" fill="#FFFFFF" stroke="#C5DDD2" strokeWidth="1.5" strokeLinejoin="round" />
      <rect x="56" y="66" width="32" height="4" rx="2" fill="#356B55" fillOpacity="0.65" />
      <rect x="56" y="75" width="42" height="4" rx="2" fill="#D5E3DC" />
      {/* Right chat bubble */}
      <rect x="148" y="68" width="70" height="34" rx="12" fill="#356B55" />
      <path d="M206 102L210 110L196 102H206Z" fill="#356B55" />
      <rect x="160" y="79" width="38" height="4" rx="2" fill="#FFFFFF" fillOpacity="0.92" />
      <rect x="160" y="88" width="24" height="4" rx="2" fill="#C5DDD2" />
      {/* Compass pin badge */}
      <circle cx="126" cy="54" r="15" fill="#FFFFFF" stroke="#356B55" strokeWidth="2" />
      <path d="M126 45L130.5 58.5L126 55.8L121.5 58.5L126 45Z" fill="#356B55" />
      {/* Trees */}
      <circle cx="72" cy="126" r="8" fill="#2A5745" />
      <circle cx="84" cy="129" r="6" fill="#468068" />
      <circle cx="186" cy="125" r="7" fill="#2A5745" />
    </svg>
  );
}

function TourThumb({ src, alt, className, iconSize = 18 }) {
  const [failed, setFailed] = useState(false);
  const resolved = resolveMediaUrl(src);

  useEffect(() => {
    setFailed(false);
  }, [resolved]);

  return (
    <div className={className}>
      {resolved && !failed ? (
        <img src={resolved} alt={alt} onError={() => setFailed(true)} />
      ) : (
        <Compass size={iconSize} aria-hidden="true" />
      )}
    </div>
  );
}

function VendorLogoAvatar({ logoUrl, brandName, sizeClass = "w-12 h-12", iconSize = 20 }) {
  const [imgFailed, setImgFailed] = useState(false);
  const resolved = resolveMediaUrl(logoUrl);

  useEffect(() => {
    setImgFailed(false);
  }, [resolved]);

  if (resolved && !imgFailed) {
    return (
      <img
        src={resolved}
        alt={brandName}
        onError={() => setImgFailed(true)}
        className={`${sizeClass} rounded-full object-cover border border-[#E5EAE5] shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-full bg-[#EBF3EF] text-[#356B55] font-bold text-sm flex items-center justify-center shrink-0`}
    >
      <Building2 size={iconSize} aria-hidden="true" />
    </div>
  );
}

function VendorProfileCard({ vendor, fallbackName, fallbackPhone }) {
  const brandName = vendor?.brand_name || fallbackName || "Đơn vị tổ chức";
  const phone = vendor?.phone || fallbackPhone || "Đang cập nhật";
  const rating = Number(vendor?.avg_rating || 0);
  const totalReviews = Number(vendor?.total_reviews || 0);

  return (
    <div className="rounded-xl border border-[#E5EAE5] bg-white p-4 flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <VendorLogoAvatar logoUrl={vendor?.logo_url} brandName={brandName} sizeClass="w-12 h-12" iconSize={20} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <strong className="text-sm text-[#26352E] truncate">{brandName}</strong>
            {vendor?.is_verified && (
              <BadgeCheck size={14} className="text-[#356B55] shrink-0" aria-label="Đơn vị đã xác minh" />
            )}
          </div>
          <p className="text-xs font-medium text-[#356B55] m-0">
            Đơn vị tạo tour · Tổ chức trải nghiệm
          </p>
          {vendor?.owner_name && (
            <p className="text-xs text-[#84918A] m-0 truncate">
              Đại diện: {vendor.owner_name}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 text-xs">
        <span className="inline-flex items-center gap-1 rounded-full border border-[#E5EAE5] bg-[#F7F8F5] px-2 py-0.5 text-[#516159]">
          <Star
            size={11}
            className={rating > 0 ? "text-amber-500 fill-amber-400" : "text-stone-400"}
            aria-hidden="true"
          />
          <span>
            {rating > 0
              ? `${rating.toFixed(1)} / 5.0${totalReviews ? ` (${totalReviews} đánh giá)` : ""}`
              : "Chưa có đánh giá"}
          </span>
        </span>
        {Number(vendor?.total_tours || 0) > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full border border-[#E5EAE5] bg-[#F7F8F5] px-2 py-0.5 text-[#516159] tc-tabular">
            {vendor.total_tours} tour hoạt động
          </span>
        )}
        {vendor?.joined_at && (
          <span className="inline-flex items-center gap-1 rounded-full border border-[#E5EAE5] bg-[#F7F8F5] px-2 py-0.5 text-[#84918A] tc-tabular">
            Tham gia: {vendor.joined_at}
          </span>
        )}
        {vendor?.business_license_code && (
          <span className="inline-flex items-center gap-1 rounded-full border border-[#E5EAE5] bg-[#F7F8F5] px-2 py-0.5 text-[#516159] font-mono">
            GPKD: {vendor.business_license_code}
          </span>
        )}
      </div>

      <div className="flex flex-col gap-1.5 pt-2 border-t border-[#E5EAE5] text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[#84918A]">
            <Phone size={12} aria-hidden="true" />
            <span>Hotline</span>
          </span>
          {phone && phone !== "Đang cập nhật" ? (
            <a
              href={`tel:${phone.replace(/\s+/g, "")}`}
              className="font-semibold text-[#356B55] hover:underline tc-tabular"
            >
              {phone}
            </a>
          ) : (
            <span className="text-[#84918A]">Đang cập nhật</span>
          )}
        </div>
        {vendor?.email && (
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[#84918A] shrink-0">
              <Mail size={12} aria-hidden="true" />
              <span>Email</span>
            </span>
            <a
              href={`mailto:${vendor.email}`}
              className="text-[#516159] hover:underline truncate"
            >
              {vendor.email}
            </a>
          </div>
        )}
      </div>
    </div>
  );
}

function MemberProfileCard({ member }) {
  const name = member?.name || "Thành viên";
  const fitnessText = member?.fitness_level
    ? FITNESS_LABELS[String(member.fitness_level).toLowerCase()] || member.fitness_level
    : null;
  const ecoPoints = Number(member?.total_eco_points || 0);

  return (
    <div className="rounded-xl border border-[#E5EAE5] bg-white p-4 flex flex-col gap-3">
      <div className="flex items-center gap-3">
        {member?.avatar_url ? (
          <img
            src={resolveMediaUrl(member.avatar_url)}
            alt={name}
            className="w-12 h-12 rounded-full object-cover border border-[#E5EAE5] shrink-0"
          />
        ) : (
          <div className="w-12 h-12 rounded-full bg-[#EBF3EF] text-[#356B55] font-bold text-sm flex items-center justify-center shrink-0">
            {getInitials(name, "DK")}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <strong className="text-sm text-[#26352E] block truncate">{name}</strong>
          <p className="text-xs font-medium text-[#356B55] m-0">
            {member?.role_label || "Du Khách"}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 text-xs">
        {ecoPoints > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full border border-[#E5EAE5] bg-[#F7F8F5] px-2 py-0.5 text-[#516159] tc-tabular">
            <Leaf size={11} className="text-[#356B55]" aria-hidden="true" />
            <span>{ecoPoints.toLocaleString("vi-VN")} RE-Points</span>
          </span>
        )}
        {fitnessText && (
          <span className="inline-flex items-center gap-1 rounded-full border border-[#E5EAE5] bg-[#F7F8F5] px-2 py-0.5 text-[#516159]">
            Thể lực: {fitnessText}
          </span>
        )}
        {member?.joined_at && (
          <span className="inline-flex items-center gap-1 rounded-full border border-[#E5EAE5] bg-[#F7F8F5] px-2 py-0.5 text-[#84918A] tc-tabular">
            Tham gia: {member.joined_at}
          </span>
        )}
      </div>

      {(member?.guests_count || member?.checkin_status) && (
        <div className="flex flex-col gap-1.5 pt-2 border-t border-[#E5EAE5] text-xs">
          {member?.guests_count && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#84918A]">Số lượng khách</span>
              <span className="font-semibold text-[#26352E] tc-tabular">
                {member.guests_count} khách
              </span>
            </div>
          )}
          {member?.checkin_status && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#84918A]">Trạng thái vé</span>
              <span className="font-medium text-[#356B55]">{member.checkin_status}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function GuideProfileCard({ guide, fallbackName, fallbackPhone, compact = false }) {
  const name = guide?.name || fallbackName || "Đang phân công HDV";
  const initials = getInitials(name, "HD");
  const phone = guide?.phone || fallbackPhone || "Đang cập nhật";
  const languages = Array.isArray(guide?.languages) ? guide.languages : [];
  const hasAssigned = Boolean(guide?.is_assigned_guide);
  const expYears = Number(guide?.experience_years || 0);
  const rating = Number(guide?.avg_rating || 0);

  return (
    <div
      className={`rounded-xl border border-[#E5EAE5] bg-[#F7F8F5]/65 ${
        compact ? "p-3" : "p-3.5"
      } flex flex-col gap-2.5`}
    >
      <div className="flex items-center gap-2.5">
        {guide?.avatar_url ? (
          <img
            src={resolveMediaUrl(guide.avatar_url)}
            alt={name}
            className={`${compact ? "w-10 h-10" : "w-11 h-11"} rounded-full object-cover border border-[#E5EAE5] shrink-0`}
          />
        ) : (
          <div
            className={`${compact ? "w-10 h-10" : "w-11 h-11"} rounded-full bg-[#EBF3EF] text-[#356B55] font-bold text-xs flex items-center justify-center shrink-0`}
          >
            {initials}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <strong className="text-[13px] text-[#26352E] truncate">{name}</strong>
            {hasAssigned && (
              <BadgeCheck size={14} className="text-[#356B55] shrink-0" aria-label="HDV đã xác minh" />
            )}
          </div>
          <p className="text-xs font-medium text-[#356B55] m-0 truncate">
            {guide?.role_label || (hasAssigned ? "Hướng Dẫn Viên Phụ Trách" : "Điều Hành Đơn Vị")}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 text-xs">
        {hasAssigned && (
          <span className="inline-flex items-center gap-1 rounded-full border border-[#E5EAE5] bg-white px-2 py-0.5 text-[#516159]">
            <Star
              size={11}
              className={rating > 0 ? "text-amber-500 fill-amber-400" : "text-stone-400"}
              aria-hidden="true"
            />
            <span>
              {rating > 0
                ? `${rating.toFixed(1)} / 5.0${guide?.total_reviews ? ` (${guide.total_reviews})` : ""}`
                : "HDV mới"}
            </span>
          </span>
        )}
        {expYears > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full border border-[#E5EAE5] bg-white px-2 py-0.5 text-[#516159] tc-tabular">
            <Award size={11} className="text-[#356B55]" aria-hidden="true" />
            <span>{expYears} năm KN</span>
          </span>
        )}
        {!compact && guide?.license_number && (
          <span className="inline-flex items-center gap-1 rounded-full border border-[#E5EAE5] bg-white px-2 py-0.5 text-[#516159] font-mono">
            Thẻ: {guide.license_number}
          </span>
        )}
      </div>

      {!compact && Array.isArray(guide?.top_tags) && guide.top_tags.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {guide.top_tags.map((item) => (
            <span
              key={item.tag}
              className="rounded-full border border-[#C5DDD2] bg-[#EBF3EF] px-2 py-0.5 text-[10.5px] font-medium text-[#356B55]"
            >
              {item.tag} ({item.count})
            </span>
          ))}
        </div>
      )}

      {languages.length > 0 && (
        <div className="flex items-start gap-2 text-xs text-[#516159]">
          <Languages size={13} className="text-[#356B55] mt-0.5 shrink-0" aria-hidden="true" />
          <span>{languages.join(", ")}</span>
        </div>
      )}

      <div className="flex flex-col gap-1.5 pt-2 border-t border-[#E5EAE5] text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[#84918A]">
            <Phone size={12} aria-hidden="true" />
            <span>Điện thoại</span>
          </span>
          {phone && phone !== "Đang cập nhật" ? (
            <a
              href={`tel:${phone.replace(/\s+/g, "")}`}
              className="font-semibold text-[#356B55] hover:underline tc-tabular"
            >
              {phone}
            </a>
          ) : (
            <span className="text-[#84918A]">Đang cập nhật</span>
          )}
        </div>
        {!compact && guide?.email && (
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[#84918A] shrink-0">
              <Mail size={12} aria-hidden="true" />
              <span>Email</span>
            </span>
            <a
              href={`mailto:${guide.email}`}
              className="text-[#516159] hover:underline truncate"
            >
              {guide.email}
            </a>
          </div>
        )}
      </div>

      {!compact && !hasAssigned && (
        <p className="text-xs text-[#84918A] m-0 leading-relaxed">
          Đơn vị tổ chức chưa gắn hướng dẫn viên riêng cho ngày này — bạn đang kết nối trực tiếp với điều hành viên phụ trách tuyến.
        </p>
      )}
    </div>
  );
}

export const UserTripChatPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const targetTourId = searchParams.get("tour_id");
  const targetDate = normalizeDateParam(searchParams.get("date"));

  const { user } = useUserEco();
  const currentUserId = user?.id || null;
  const currentUserName = user?.name || user?.email?.split("@")[0] || "Du khách";

  const [trips, , tripsQuery] = useSyncedQueryState(
    {
      queryKey: qk.inboxTrips("customer"),
      queryFn: async () => {
        const res = await api.get("/tours/inbox/trips/", {
          params: { customer_id: currentUserId, email: user?.email },
        });
        if (res.data && res.data.status === "success") {
          return Array.isArray(res.data.data) ? res.data.data : [];
        }
        throw new Error("Invalid inbox trips payload");
      },
      ...QUERY_TIERS.VOLATILE,
    },
    []
  );
  const [selectedTrip, setSelectedTrip] = useState(null);
  usePageTitle(selectedTrip?.tour_title || "Phòng chat chuyến đi");
  const [messages, setMessages] = useState([]);
  const [tripDetail, setTripDetail] = useState(null);

  const loadingTrips = tripsQuery.isPending && tripsQuery.data === undefined;
  const tripsError =
    !loadingTrips && tripsQuery.data === undefined && tripsQuery.isError
      ? [401, 403].includes(tripsQuery.error?.response?.status)
        ? "access"
        : "request"
      : "";
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [messagesError, setMessagesError] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [inputMessage, setInputMessage] = useState("");
  const [pendingFile, setPendingFile] = useState(null);
  const [pendingPreview, setPendingPreview] = useState("");
  const [lightboxImage, setLightboxImage] = useState(null);

  const [infoPanelOpen, setInfoPanelOpen] = useState(false);
  const [listDrawerOpen, setListDrawerOpen] = useState(false);
  const [mobileView, setMobileView] = useState(() => (targetTourId ? "chat" : "list"));
  const [seenMap, setSeenMap] = useState(readSeenMap);

  const [guideModalOpen, setGuideModalOpen] = useState(false);
  const [profileModal, setProfileModal] = useState(null);

  const messagesContainerRef = useRef(null);
  const shouldStickToBottomRef = useRef(true);
  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);

  const markTripSeen = (trip) => {
    if (!trip) return;
    const key = getTripKey(trip);
    const sig = getLastMessageSignature(trip);
    if (!key || !sig) return;
    setSeenMap((prev) => {
      if (prev[key] === sig) return prev;
      const next = { ...prev, [key]: sig };
      writeSeenMap(next);
      return next;
    });
  };

  const selectTripRoom = (trip) => {
    shouldStickToBottomRef.current = true;
    setSelectedTrip(trip);
    setMessagesError("");
    setSendError("");
    setListDrawerOpen(false);
    setMobileView("chat");
    markTripSeen(trip);
  };

  const openVendorProfile = () => {
    if (!selectedTrip) return;
    setProfileModal({
      type: "vendor",
      title: "Thông tin đơn vị tổ chức",
      vendor: tripDetail?.vendor || {
        brand_name: tripDetail?.vendor_name || "Đơn vị tổ chức",
        phone: tripDetail?.vendor_phone,
      },
    });
  };

  const openBqlProfile = () => {
    if (!tripDetail?.bql) return;
    setProfileModal({
      type: "bql",
      title: tripDetail.bql.role_label || "Trực Ban Kiểm Lâm",
      bql: tripDetail.bql,
    });
  };

  const openCustomerProfile = (member) => {
    if (!member) return;
    setProfileModal({
      type: "user",
      title: "Thông tin thành viên",
      member,
    });
  };

  const openSenderProfile = (msg) => {
    if (!msg) return;
    if (msg.sender_role === "bql") {
      openBqlProfile();
      return;
    }
    if (
      msg.sender_role === "vendor" ||
      (tripDetail?.vendor?.user_id &&
        msg.sender_id &&
        tripDetail.vendor.user_id === msg.sender_id &&
        tripDetail?.guide?.user_id !== msg.sender_id)
    ) {
      openVendorProfile();
      return;
    }
    if (msg.sender_role === "guide") {
      if (
        tripDetail?.vendor &&
        msg.sender_id &&
        tripDetail.vendor.user_id === msg.sender_id &&
        !tripDetail?.guide?.is_assigned_guide
      ) {
        openVendorProfile();
      } else {
        setGuideModalOpen(true);
      }
      return;
    }
    const matchedCustomer = Array.isArray(tripDetail?.customers)
      ? tripDetail.customers.find(
          (c) => c.customer_id && msg.sender_id && c.customer_id === msg.sender_id
        )
      : null;
    openCustomerProfile(
      matchedCustomer || {
        name: msg.sender_name || "Thành viên",
        avatar_url: msg.sender_avatar_url,
        role_label: msg.sender_role_label || "Du Khách",
      }
    );
  };

  const handleMessagesScroll = () => {
    const el = messagesContainerRef.current;
    if (!el) return;
    shouldStickToBottomRef.current =
      el.scrollHeight - el.scrollTop - el.clientHeight <= 60;
  };

  const scrollToBottom = (behavior = "auto") => {
    const el = messagesContainerRef.current;
    if (!el) return;
    shouldStickToBottomRef.current = true;
    el.scrollTo({ top: el.scrollHeight, behavior });
  };

  const fetchUserTrips = async () => {
    await tripsQuery.refetch();
  };

  useEffect(() => {
    if (trips.length > 0) {
      if (targetTourId) {
        const matched = trips.find(
          (t) =>
            String(t.tour_id) === String(targetTourId) &&
            (!targetDate || t.scheduled_date === targetDate)
        );
        if (matched && getTripKey(matched) !== getTripKey(selectedTrip)) {
          setSelectedTrip(matched);
          setMobileView("chat");
          markTripSeen(matched);
          return;
        }
      }
      if (!selectedTrip) {
        setSelectedTrip(trips[0]);
        markTripSeen(trips[0]);
      }
    } else if (tripsQuery.isSuccess) {
      setSelectedTrip(null);
    }
  }, [trips, tripsQuery.isSuccess, targetTourId, targetDate]);

  const fetchMessages = async (trip, showSpinner = false) => {
    if (!trip) return;
    if (showSpinner) {
      setLoadingMessages(true);
      setMessagesError("");
    }
    try {
      const res = await api.get("/tours/inbox/messages/", {
        params: { tour_id: trip.tour_id, date: trip.scheduled_date },
      });
      if (res.data && res.data.status === "success") {
        const nextMessages = res.data.data.messages || [];
        setMessages(nextMessages);
        setTripDetail(res.data.data.trip || null);
        setMessagesError("");
        markTripSeen(trip);
      }
    } catch (err) {
      if (showSpinner) {
        setMessagesError([401, 403].includes(err?.response?.status) ? "access" : "request");
      }
    } finally {
      if (showSpinner) setLoadingMessages(false);
    }
  };

  const prevUserIdRef = useRef(currentUserId);
  useEffect(() => {
    if (currentUserId && prevUserIdRef.current !== currentUserId) {
      prevUserIdRef.current = currentUserId;
      tripsQuery.refetch();
    }
  }, [currentUserId, tripsQuery.refetch]);

  useEffect(() => {
    if (!selectedTrip) return undefined;
    fetchMessages(selectedTrip, true);
    const interval = window.setInterval(() => {
      if (typeof document === "undefined" || !document.hidden) {
        fetchMessages(selectedTrip, false);
      }
    }, 5000);
    return () => window.clearInterval(interval);
  }, [selectedTrip?.tour_id, selectedTrip?.scheduled_date]);

  useEffect(() => {
    shouldStickToBottomRef.current = true;
  }, [selectedTrip?.tour_id, selectedTrip?.scheduled_date]);

  useEffect(() => {
    if (!shouldStickToBottomRef.current) return undefined;
    const frame = window.requestAnimationFrame(() => scrollToBottom());
    return () => window.cancelAnimationFrame(frame);
  }, [messages.length, messages[messages.length - 1]?.id, selectedTrip?.tour_id]);

  // Close overlays on Escape
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setLightboxImage(null);
        setGuideModalOpen(false);
        setProfileModal(null);
        setListDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Auto-grow composer textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(120, Math.max(28, el.scrollHeight))}px`;
  }, [inputMessage]);

  const clearPendingAttachment = () => {
    setPendingFile(null);
    setPendingPreview("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const validationError = validateImageFile(file);
    if (validationError) {
      setSendError(validationError);
      event.target.value = "";
      return;
    }
    setSendError("");
    setPendingFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPendingPreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSendMessage = async (event) => {
    if (event) event.preventDefault();
    const textToSend = inputMessage.trim();
    if ((!textToSend && !pendingFile) || !selectedTrip || sending) return;

    const fileToSend = pendingFile;
    const previewToSend = pendingPreview;
    const tempId = `temp-${Date.now()}`;

    setSendError("");
    setInputMessage("");
    clearPendingAttachment();
    shouldStickToBottomRef.current = true;
    setSending(true);

    const optimisticMsg = {
      id: tempId,
      sender_id: currentUserId || 9999,
      sender_name: currentUserName,
      sender_role: "customer",
      sender_role_label: "Du khách",
      content: textToSend || "Đã gửi hình ảnh đính kèm",
      message_type: fileToSend ? "image" : "text",
      image_url: previewToSend || null,
      created_at: new Date().toISOString(),
      time_formatted: new Date().toLocaleTimeString("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
      }),
      is_me: true,
      _deliveryStatus: "sending",
    };

    setMessages((prev) => [...prev, optimisticMsg]);
    setTimeout(() => scrollToBottom("smooth"), 30);

    try {
      let uploadedImageUrl = null;
      if (fileToSend) {
        uploadedImageUrl = await uploadImageToSupabase(fileToSend, "trip-chat");
        if (!uploadedImageUrl) {
          uploadedImageUrl = await resizeImageToDataUrl(fileToSend, 1024, 0.82);
        }
      }

      const res = await api.post("/tours/inbox/messages/", {
        tour_id: selectedTrip.tour_id,
        scheduled_date: selectedTrip.scheduled_date,
        content: textToSend || "Đã gửi hình ảnh đính kèm",
        message_type: uploadedImageUrl ? "image" : "text",
        image_url: uploadedImageUrl || null,
        sender_id: currentUserId,
      });

      if (res.data && res.data.status === "success") {
        await fetchMessages(selectedTrip, false);
        fetchUserTrips(false);
      } else {
        setMessages((prev) =>
          prev.map((m) => (m.id === tempId ? { ...m, _deliveryStatus: "failed" } : m))
        );
        setSendError(res.data?.message || "Không thể gửi tin nhắn. Vui lòng thử lại.");
      }
    } catch (err) {
      setMessages((prev) =>
        prev.map((m) => (m.id === tempId ? { ...m, _deliveryStatus: "failed" } : m))
      );
      setSendError(
        err?.response?.data?.message ||
          "Gửi tin nhắn thất bại. Vui lòng kiểm tra kết nối và thử lại."
      );
    } finally {
      setSending(false);
    }
  };

  const handleTextareaKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const filteredTrips = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase();
    return trips.filter((t) => {
      const status = getTripStatus(t);
      if (statusFilter !== "all" && status.key !== statusFilter) return false;
      if (!keyword) return true;
      return [
        t.tour_title,
        formatTripDate(t),
        t.scheduled_date,
        formatTripCode(t),
        t.order_code,
        t.guide_name,
      ].some((field) => String(field || "").toLowerCase().includes(keyword));
    });
  }, [trips, searchTerm, statusFilter]);

  // Group messages by date for clean date separators
  const messageGroups = useMemo(() => {
    const groups = [];
    let currentKey = "";
    for (const msg of messages) {
      const dateKey = formatDateKeyFromIso(msg.created_at);
      if (dateKey !== currentKey) {
        currentKey = dateKey;
        groups.push({ dateKey, label: formatDateDividerLabel(dateKey), items: [] });
      }
      groups[groups.length - 1].items.push(msg);
    }
    return groups;
  }, [messages]);

  const selectedTripStatus = selectedTrip ? getTripStatus(selectedTrip) : null;
  const selectedTripCode = selectedTrip ? formatTripCode(selectedTrip) : "";
  const selectedMemberCount = selectedTrip
    ? Number(
        tripDetail?.total_members ??
          selectedTrip?.participants_count ??
          selectedTrip?.total_guests ??
          0
      )
    : 0;
  const selectedGuideName = selectedTrip
    ? tripDetail?.guide?.name || selectedTrip?.guide_name || ""
    : "";
  const selectedCoverUrl =
    tripDetail?.cover_image_url || selectedTrip?.cover_image_url || "";

  const isTripUnread = (trip) => {
    if (!trip?.last_message) return false;
    if (
      selectedTrip?.tour_id === trip.tour_id &&
      selectedTrip?.scheduled_date === trip.scheduled_date
    ) {
      return false;
    }
    const sig = getLastMessageSignature(trip);
    const seenSig = seenMap[getTripKey(trip)];
    return Boolean(sig && seenSig !== sig);
  };

  return (
    <div
      className={`tc-shell ${mobileView === "chat" && selectedTrip ? "is-mobile-chat" : "is-mobile-list"}`}
    >
      {/* Backdrop for tablet trip list drawer */}
      {listDrawerOpen && (
        <button
          type="button"
          className="tc-drawer-backdrop"
          aria-label="Đóng danh sách chuyến đi"
          onClick={() => setListDrawerOpen(false)}
        />
      )}

      {/* Column 2: Trip Conversation List (288–320px) */}
      <aside
        className={`tc-list-panel ${listDrawerOpen ? "is-open" : ""}`}
        aria-label="Danh sách phòng chat chuyến đi"
      >
        <div className="tc-list-header">
          <div className="tc-list-title-row">
            <div className="tc-list-title-group">
              <h2 className="tc-list-title">Phòng chat chuyến đi</h2>
              <span className="tc-count-pill">{trips.length}</span>
            </div>
            <button
              type="button"
              className="tc-btn tc-btn-ghost tc-btn-icon tc-list-close-btn"
              aria-label="Đóng danh sách chuyến đi"
              onClick={() => setListDrawerOpen(false)}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>

          <div className="tc-search-box">
            <Search size={14} aria-hidden="true" />
            <input
              type="text"
              aria-label="Tìm chuyến đi"
              placeholder="Tìm tên tour, mã đơn, HDV..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button
                type="button"
                className="tc-search-clear"
                aria-label="Xóa từ khóa tìm kiếm"
                onClick={() => setSearchTerm("")}
              >
                <X size={11} aria-hidden="true" />
              </button>
            )}
          </div>

          {trips.length > 0 && (
            <div className="tc-filter-row" role="tablist" aria-label="Lọc trạng thái chuyến đi">
              {[
                { id: "all", label: "Tất cả" },
                { id: "ongoing", label: "Đang diễn ra" },
                { id: "upcoming", label: "Sắp khởi hành" },
                { id: "ended", label: "Đã kết thúc" },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={statusFilter === item.id}
                  onClick={() => setStatusFilter(item.id)}
                  className={`tc-filter-chip ${statusFilter === item.id ? "is-active" : ""}`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="tc-list-scroll">
          {loadingTrips ? (
            <>
              {[1, 2, 3].map((n) => (
                <div key={n} className="tc-skeleton-card" aria-hidden="true">
                  <div className="tc-skel" style={{ width: 52, height: 52, borderRadius: 12 }} />
                  <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8 }}>
                    <div className="tc-skel" style={{ width: "75%", height: 13 }} />
                    <div className="tc-skel" style={{ width: "52%", height: 11 }} />
                    <div className="tc-skel" style={{ width: "90%", height: 11 }} />
                  </div>
                </div>
              ))}
            </>
          ) : tripsError === "access" ? (
            <div className="tc-list-empty" role="alert">
              <div className="tc-list-empty-icon" style={{ background: "#FCEEEB", color: "#A63C2B" }}>
                <AlertCircle size={24} aria-hidden="true" />
              </div>
              <h3>Cần đăng nhập</h3>
              <p>Vui lòng đăng nhập bằng tài khoản du khách để xem các phòng chat chuyến đi.</p>
              <Link to="/login" className="tc-btn tc-btn-primary tc-btn-sm">
                Đăng nhập
              </Link>
            </div>
          ) : tripsError ? (
            <div className="tc-list-empty" role="alert">
              <div className="tc-list-empty-icon" style={{ background: "#FCEEEB", color: "#A63C2B" }}>
                <AlertCircle size={24} aria-hidden="true" />
              </div>
              <h3>Không tải được danh sách</h3>
              <p>Không thể kết nối máy chủ. Vui lòng thử tải lại.</p>
              <button
                type="button"
                className="tc-btn tc-btn-secondary tc-btn-sm"
                onClick={() => fetchUserTrips(true)}
              >
                <RefreshCw size={13} aria-hidden="true" />
                <span>Thử lại</span>
              </button>
            </div>
          ) : trips.length === 0 ? (
            <div className="tc-list-empty">
              <div className="tc-list-empty-icon">
                <MessageSquare size={24} aria-hidden="true" />
              </div>
              <h3>Chưa có chuyến đi nào</h3>
              <p>
                Phòng chat sẽ tự động mở sau khi bạn đặt và thanh toán tour khám phá Sơn Trà.
              </p>
              <button
                type="button"
                className="tc-btn tc-btn-primary tc-btn-sm"
                onClick={() => navigate("/dashboard/trekking")}
              >
                <Compass size={14} aria-hidden="true" />
                <span>Khám phá tour</span>
              </button>
            </div>
          ) : filteredTrips.length === 0 ? (
            <div className="tc-list-empty">
              <div className="tc-list-empty-icon">
                <Search size={22} aria-hidden="true" />
              </div>
              <h3>Không tìm thấy kết quả</h3>
              <p>Thử từ khóa khác hoặc xóa bộ lọc trạng thái.</p>
              <button
                type="button"
                className="tc-btn tc-btn-secondary tc-btn-sm"
                onClick={() => {
                  setSearchTerm("");
                  setStatusFilter("all");
                }}
              >
                Xóa bộ lọc
              </button>
            </div>
          ) : (
            filteredTrips.map((trip) => {
              const isSelected =
                selectedTrip?.tour_id === trip.tour_id &&
                selectedTrip?.scheduled_date === trip.scheduled_date;
              const status = getTripStatus(trip);
              const unread = isTripUnread(trip);
              const lastMsg = trip.last_message;
              const previewContent = String(lastMsg?.content || "").replace(/\s*\n+\s*/g, " · ");
              const previewText = lastMsg
                ? `${lastMsg.sender_name ? `${lastMsg.sender_name}: ` : ""}${previewContent}`
                : "Chưa có tin nhắn · Bắt đầu trò chuyện";

              return (
                <button
                  key={getTripKey(trip)}
                  type="button"
                  onClick={() => selectTripRoom(trip)}
                  className={`tc-trip-card ${isSelected ? "is-selected" : ""} ${unread ? "is-unread" : ""}`}
                >
                  <div style={{ position: "relative", flexShrink: 0 }}>
                    <TourThumb
                      src={trip.cover_image_url}
                      alt={trip.tour_title}
                      className="tc-trip-thumb"
                      iconSize={20}
                    />
                    <span
                      className={`tc-trip-status-indicator ${status.className}`}
                      title={status.label}
                      aria-hidden="true"
                    />
                  </div>

                  <div className="tc-trip-card-body">
                    <div className="tc-trip-card-top">
                      <h3 className="tc-trip-card-title">{trip.tour_title}</h3>
                      {lastMsg?.time_formatted && (
                        <span className="tc-trip-card-time tc-tabular">
                          {lastMsg.time_formatted}
                        </span>
                      )}
                    </div>

                    <div className="tc-trip-card-meta">
                      <span className={`tc-status-badge ${status.className}`}>
                        <span className="tc-status-dot" aria-hidden="true" />
                        <span>{status.label}</span>
                      </span>
                      <span className="tc-trip-card-meta-item tc-tabular">
                        <CalendarDays size={11} aria-hidden="true" />
                        <span>{formatTripDate(trip)}</span>
                      </span>
                    </div>

                    {trip.guide_name && (
                      <div className="tc-trip-card-meta">
                        <span className="tc-trip-card-meta-item">
                          <UserCheck size={11} aria-hidden="true" />
                          <span className="truncate">HDV: {trip.guide_name}</span>
                        </span>
                      </div>
                    )}

                    <div className="tc-trip-card-bottom">
                      <p className="tc-trip-card-preview">{previewText}</p>
                      {unread && (
                        <span className="tc-unread-badge" aria-label="Có tin nhắn mới">
                          1
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Column 3: Conversation Area or Professional Empty State */}
      <section className="tc-chat-panel" aria-label="Khu vực trò chuyện">
        {!selectedTrip ? (
          <>
            {/* Tablet/Mobile header bar so user can still open trip drawer */}
            <header className="tc-chat-header" style={{ display: "flex", minHeight: 60 }}>
              <div className="tc-chat-header-left">
                <button
                  type="button"
                  className="tc-btn tc-btn-secondary tc-btn-icon tc-drawer-toggle-btn"
                  aria-label="Mở danh sách chuyến đi"
                  onClick={() => setListDrawerOpen(true)}
                >
                  <Menu size={16} aria-hidden="true" />
                </button>
                <div className="tc-chat-header-copy">
                  <span className="tc-chat-meta">
                    Kênh trao đổi trực tiếp giữa Du khách, Hướng dẫn viên &amp; BQL Sơn Trà
                  </span>
                </div>
              </div>
            </header>

            <div className="tc-empty-stage">
              <div className="tc-empty-card">
                <SonTraChatIllustration />
                <div>
                  <h2>Kết nối cùng hành trình của bạn</h2>
                  <p style={{ marginTop: 8 }}>
                    Trao đổi trực tiếp với hướng dẫn viên để chuẩn bị cho chuyến khám phá Sơn Trà.
                  </p>
                </div>

                <div className="tc-empty-actions">
                  <button
                    type="button"
                    className="tc-btn tc-btn-primary"
                    onClick={() => navigate("/dashboard/bookings")}
                  >
                    <CalendarDays size={15} aria-hidden="true" />
                    <span>Xem chuyến đi của tôi</span>
                  </button>
                  {trips.length > 0 ? (
                    <button
                      type="button"
                      className="tc-btn tc-btn-secondary"
                      onClick={() => selectTripRoom(trips[0])}
                    >
                      <MessageSquare size={15} aria-hidden="true" />
                      <span>Mở phòng chat gần nhất</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="tc-btn tc-btn-secondary"
                      onClick={() => navigate("/dashboard/trekking")}
                    >
                      <Compass size={15} aria-hidden="true" />
                      <span>Khám phá tour</span>
                    </button>
                  )}
                </div>

                <div className="tc-empty-highlights">
                  <div className="tc-empty-highlight">
                    <span className="tc-empty-highlight-icon">
                      <UserCheck size={16} aria-hidden="true" />
                    </span>
                    <span>Kết nối HDV đoàn</span>
                  </div>
                  <div className="tc-empty-highlight">
                    <span className="tc-empty-highlight-icon">
                      <MapPin size={16} aria-hidden="true" />
                    </span>
                    <span>Cập nhật điểm tập kết</span>
                  </div>
                  <div className="tc-empty-highlight">
                    <span className="tc-empty-highlight-icon">
                      <ShieldAlert size={16} aria-hidden="true" />
                    </span>
                    <span>Hỗ trợ BQL 24/7</span>
                  </div>
                </div>
              </div>
            </div>
          </>
        ) : (
          <>
            {/* Active Chat Header */}
            <header className="tc-chat-header">
              <div className="tc-chat-header-left">
                <button
                  type="button"
                  className="tc-btn tc-btn-secondary tc-btn-icon tc-mobile-back-btn"
                  aria-label="Quay lại danh sách chuyến đi"
                  onClick={() => setMobileView("list")}
                >
                  <ArrowLeft size={16} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="tc-btn tc-btn-secondary tc-btn-icon tc-drawer-toggle-btn"
                  aria-label="Mở danh sách chuyến đi"
                  onClick={() => setListDrawerOpen(true)}
                >
                  <Menu size={16} aria-hidden="true" />
                </button>

                <TourThumb
                  src={selectedCoverUrl}
                  alt={selectedTrip.tour_title}
                  className="tc-chat-header-thumb"
                  iconSize={18}
                />

                <div className="tc-chat-header-copy">
                  <div className="tc-chat-title-row">
                    {selectedTripStatus && (
                      <span className={`tc-status-badge hidden sm:inline-flex ${selectedTripStatus.className}`}>
                        <span className="tc-status-dot" aria-hidden="true" />
                        <span>{selectedTripStatus.label}</span>
                      </span>
                    )}
                  </div>
                  <div className="tc-chat-meta tc-tabular">
                    {selectedTripCode && <span>Mã đơn: {selectedTripCode}</span>}
                    <span>· {formatTripDate(selectedTrip, tripDetail)}</span>
                    {selectedGuideName && (
                      <button
                        type="button"
                        className="tc-chat-meta-link"
                        onClick={() => setGuideModalOpen(true)}
                      >
                        <UserCheck size={12} aria-hidden="true" />
                        <span>HDV: {selectedGuideName}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="tc-chat-header-actions">
                <button
                  type="button"
                  className="tc-btn tc-btn-secondary tc-btn-sm hidden md:inline-flex"
                  onClick={() => navigate(`/dashboard/trekking/${selectedTrip.tour_id}`)}
                >
                  <span>Chi tiết chuyến đi</span>
                  <ExternalLink size={13} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={`tc-btn tc-btn-secondary tc-btn-sm ${infoPanelOpen ? "is-active" : ""}`}
                  aria-label={infoPanelOpen ? "Thu gọn thông tin chuyến đi" : "Mở thông tin chuyến đi"}
                  aria-expanded={infoPanelOpen}
                  title={infoPanelOpen ? "Thu gọn thông tin" : "Xem thông tin chuyến đi"}
                  onClick={() => setInfoPanelOpen((prev) => !prev)}
                >
                  {infoPanelOpen ? (
                    <PanelRightClose size={15} aria-hidden="true" />
                  ) : (
                    <PanelRightOpen size={15} aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline">Thông tin</span>
                </button>
              </div>
            </header>

            {/* Compact Pinned Notice */}
            <div className="tc-notice-bar">
              <Pin size={14} aria-hidden="true" />
              <span>
                Vui lòng có mặt tại điểm tập kết trước giờ khởi hành <strong>15 phút</strong> và mang theo giày bám tốt.
              </span>
            </div>

            {/* Messages Stream */}
            <div
              ref={messagesContainerRef}
              className="tc-messages"
              onScroll={handleMessagesScroll}
            >
              <div className="tc-messages-inner">
                {loadingMessages ? (
                  <div className="tc-stream-notice" role="status">
                    <Loader2 size={22} className="animate-spin text-[#356B55]" aria-hidden="true" />
                    <h3>Đang tải hội thoại...</h3>
                    <p>Đang đồng bộ tin nhắn mới nhất từ đoàn.</p>
                  </div>
                ) : messagesError === "access" ? (
                  <div className="tc-stream-notice is-error" role="alert">
                    <AlertCircle size={22} className="text-[#A63C2B]" aria-hidden="true" />
                    <h3>Không có quyền truy cập</h3>
                    <p>Bạn chỉ có thể tham gia phòng chat của các chuyến đi đã đặt và thanh toán.</p>
                  </div>
                ) : messagesError ? (
                  <div className="tc-stream-notice is-error" role="alert">
                    <AlertCircle size={22} className="text-[#A63C2B]" aria-hidden="true" />
                    <h3>Không tải được tin nhắn</h3>
                    <p>Kết nối bị gián đoạn. Vui lòng thử tải lại phòng chat.</p>
                    <button
                      type="button"
                      className="tc-btn tc-btn-secondary tc-btn-sm"
                      onClick={() => fetchMessages(selectedTrip, true)}
                    >
                      <RefreshCw size={13} aria-hidden="true" />
                      <span>Thử lại</span>
                    </button>
                  </div>
                ) : messages.length === 0 ? (
                  <div className="tc-stream-notice">
                    <div className="tc-list-empty-icon">
                      <MessageSquare size={22} aria-hidden="true" />
                    </div>
                    <h3>Bắt đầu trò chuyện cùng đoàn</h3>
                    <p>
                      Hãy gửi lời chào tới hướng dẫn viên hoặc hỏi thông tin chuẩn bị trước chuyến đi.
                    </p>
                  </div>
                ) : (
                  messageGroups.map((group) => (
                    <React.Fragment key={group.dateKey}>
                      <div className="tc-date-divider" role="separator">
                        <span>{group.label}</span>
                      </div>

                      {group.items.map((msg) => {
                        if (isSystemWelcomeMessage(msg)) {
                          return <SystemWelcomeCard key={msg.id} message={msg} />;
                        }

                        const isMe = Boolean(
                          msg.is_me ||
                            (currentUserId && msg.sender_id && Number(msg.sender_id) === Number(currentUserId))
                        );
                        const hasImg = isImageAttachmentUrl(msg.image_url, msg.message_type);
                        const hasOtherFile = Boolean(msg.image_url && !hasImg);
                        const isFailed = msg._deliveryStatus === "failed";
                        const isSendingMsg = msg._deliveryStatus === "sending";
                        const roleChipClass =
                          msg.sender_role === "bql"
                            ? "is-bql"
                            : msg.sender_role === "vendor"
                              ? "is-vendor"
                              : "is-guide";

                        return (
                          <div
                            key={msg.id}
                            className={`tc-msg-row ${isMe ? "is-me" : "is-other"} ${isFailed ? "is-failed" : ""}`}
                          >
                            {!isMe && (
                              <button
                                type="button"
                                onClick={() => openSenderProfile(msg)}
                                aria-label={`Xem thông tin ${msg.sender_name || "thành viên"}`}
                                className="tc-msg-avatar"
                              >
                                {msg.sender_avatar_url ? (
                                  <img
                                    src={resolveMediaUrl(msg.sender_avatar_url)}
                                    alt={msg.sender_name || "Thành viên"}
                                  />
                                ) : (
                                  getInitials(msg.sender_name, "ST")
                                )}
                              </button>
                            )}

                            <div className="tc-msg-col">
                              {!isMe && (
                                <div className="tc-msg-sender-line">
                                  <button
                                    type="button"
                                    onClick={() => openSenderProfile(msg)}
                                    className="tc-msg-sender-btn"
                                  >
                                    {msg.sender_name || "Thành viên"}
                                  </button>
                                  {msg.sender_role_label && msg.sender_role !== "customer" && (
                                    <span className={`tc-role-chip ${roleChipClass}`}>
                                      {msg.sender_role_label}
                                    </span>
                                  )}
                                </div>
                              )}

                              <div className="tc-bubble">
                                {hasImg && (
                                  <button
                                    type="button"
                                    className="tc-bubble-image-btn"
                                    onClick={() =>
                                      setLightboxImage({
                                        url: resolveMediaUrl(msg.image_url),
                                        alt: msg.content || "Hình ảnh đính kèm",
                                      })
                                    }
                                    aria-label="Phóng to hình ảnh"
                                  >
                                    <img
                                      src={resolveMediaUrl(msg.image_url)}
                                      alt={msg.content || "Hình ảnh đính kèm"}
                                    />
                                  </button>
                                )}

                                {hasOtherFile && (
                                  <a
                                    href={resolveMediaUrl(msg.image_url)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium mb-1.5"
                                    style={{
                                      background: isMe ? "rgba(255,255,255,0.16)" : "#F2F4F0",
                                      color: isMe ? "#FFFFFF" : "#26352E",
                                      textDecoration: "none",
                                    }}
                                  >
                                    <FileText size={14} aria-hidden="true" />
                                    <span>Tệp đính kèm</span>
                                    <ExternalLink size={12} aria-hidden="true" />
                                  </a>
                                )}

                                {msg.content &&
                                  !(hasImg && msg.content === "Đã gửi hình ảnh đính kèm") && (
                                    <p className="tc-bubble-text">{msg.content}</p>
                                  )}
                              </div>

                              <div className="tc-msg-footer tc-tabular">
                                <span>{msg.time_formatted || ""}</span>
                                {isMe && (
                                  <span className={`tc-msg-status ${isFailed ? "is-error" : ""}`}>
                                    {isSendingMsg ? (
                                      <>
                                        <Loader2 size={11} className="animate-spin" aria-hidden="true" />
                                        <span>Đang gửi</span>
                                      </>
                                    ) : isFailed ? (
                                      <>
                                        <AlertCircle size={11} aria-hidden="true" />
                                        <span>Gửi lỗi</span>
                                      </>
                                    ) : (
                                      <>
                                        <CheckCheck size={12} className="text-[#356B55]" aria-hidden="true" />
                                        <span>Đã gửi</span>
                                      </>
                                    )}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </React.Fragment>
                  ))
                )}
              </div>
            </div>

            {/* Fixed Bottom Composer */}
            <div className="tc-composer-wrap">
              <div className="tc-composer-inner">
                {sendError && (
                  <div role="alert" className="tc-error-banner">
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <AlertCircle size={14} className="shrink-0" aria-hidden="true" />
                      <span>{sendError}</span>
                    </span>
                    <button
                      type="button"
                      className="border-0 bg-transparent text-inherit cursor-pointer p-0.5 shrink-0"
                      aria-label="Đóng thông báo lỗi"
                      onClick={() => setSendError("")}
                    >
                      <X size={14} aria-hidden="true" />
                    </button>
                  </div>
                )}

                {pendingFile && pendingPreview && (
                  <div className="tc-attachment-preview">
                    <img src={pendingPreview} alt={pendingFile.name} />
                    <div className="tc-attachment-meta">
                      <strong>{pendingFile.name}</strong>
                      <span className="tc-tabular">
                        {(pendingFile.size / 1024).toFixed(0)} KB · Sẵn sàng gửi
                      </span>
                    </div>
                    <button
                      type="button"
                      className="tc-btn tc-btn-ghost tc-btn-icon"
                      aria-label="Gỡ ảnh đính kèm"
                      onClick={clearPendingAttachment}
                    >
                      <X size={14} aria-hidden="true" />
                    </button>
                  </div>
                )}

                <form className="tc-composer-form" onSubmit={handleSendMessage}>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={handleFileChange}
                    style={{ display: "none" }}
                    aria-label="Tải lên hình ảnh"
                  />

                  <div className="tc-composer-input-box">
                    <button
                      type="button"
                      className="tc-attach-btn"
                      aria-label="Đính kèm hình ảnh"
                      title="Đính kèm hình ảnh (JPG, PNG, WebP)"
                      disabled={sending}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Paperclip size={16} aria-hidden="true" />
                    </button>

                    <textarea
                      ref={textareaRef}
                      rows={1}
                      aria-label="Nhập tin nhắn"
                      placeholder={`Nhắn tin tới đoàn ${selectedTrip.tour_title}...`}
                      value={inputMessage}
                      onChange={(e) => setInputMessage(e.target.value)}
                      onKeyDown={handleTextareaKeyDown}
                      disabled={sending}
                    />
                  </div>

                  <button
                    type="submit"
                    className="tc-btn tc-btn-primary tc-send-btn"
                    disabled={(!inputMessage.trim() && !pendingFile) || sending}
                  >
                    {sending ? (
                      <Loader2 size={15} className="animate-spin" aria-hidden="true" />
                    ) : (
                      <Send size={15} aria-hidden="true" />
                    )}
                    <span>Gửi</span>
                  </button>
                </form>
              </div>
            </div>
          </>
        )}
      </section>

      {/* Right Column: Collapsible Trip Info Panel (300px) */}
      {selectedTrip && (
        <>
          {infoPanelOpen && (
            <button
              type="button"
              className="tc-drawer-backdrop tc-info-panel-backdrop"
              aria-label="Đóng panel thông tin chuyến đi"
              onClick={() => setInfoPanelOpen(false)}
            />
          )}

          <aside
            className={`tc-info-panel ${infoPanelOpen ? "is-open" : ""}`}
            aria-label="Thông tin chuyến đi"
          >
            <div className="tc-info-header">
              <h2>Thông tin chuyến đi</h2>
              <button
                type="button"
                className="tc-btn tc-btn-ghost tc-btn-icon"
                aria-label="Thu gọn panel thông tin"
                onClick={() => setInfoPanelOpen(false)}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <div className="tc-info-scroll">
              {/* Tour summary */}
              <div className="tc-info-section">
                <TourThumb
                  src={selectedCoverUrl}
                  alt={selectedTrip.tour_title}
                  className="tc-info-cover"
                  iconSize={26}
                />
                <div className="flex items-center justify-between gap-2">
                  {selectedTripStatus && (
                    <span className={`tc-status-badge ${selectedTripStatus.className}`}>
                      <span className="tc-status-dot" aria-hidden="true" />
                      <span>{selectedTripStatus.label}</span>
                    </span>
                  )}
                  {selectedTripCode && (
                    <span className="text-xs font-mono font-semibold text-[#84918A]">
                      {selectedTripCode}
                    </span>
                  )}
                </div>
                <h3 className="tc-info-tour-title">{selectedTrip.tour_title}</h3>
                {(tripDetail?.tour_type_label || tripDetail?.difficulty_label) && (
                  <div className="flex flex-wrap gap-1.5">
                    {tripDetail?.tour_type_label && (
                      <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-[#F7F8F5] border border-[#E5EAE5] text-[#516159]">
                        {tripDetail.tour_type_label}
                      </span>
                    )}
                    {tripDetail?.difficulty_label && (
                      <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-[#EBF3EF] border border-[#C5DDD2] text-[#356B55]">
                        Độ khó: {tripDetail.difficulty_label}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Schedule & Meeting Point */}
              <div className="tc-info-section">
                <h4 className="tc-info-label">Lịch trình &amp; Điểm tập kết</h4>

                <div className="tc-info-row">
                  <span className="tc-info-row-icon">
                    <CalendarDays size={14} aria-hidden="true" />
                  </span>
                  <div className="tc-info-row-copy tc-tabular">
                    <span>Ngày khởi hành</span>
                    <strong>{formatTripDate(selectedTrip, tripDetail)}</strong>
                  </div>
                </div>

                {tripDetail?.time_slot && (
                  <div className="tc-info-row">
                    <span className="tc-info-row-icon">
                      <Clock size={14} aria-hidden="true" />
                    </span>
                    <div className="tc-info-row-copy tc-tabular">
                      <span>Khung giờ</span>
                      <strong>{tripDetail.time_slot}</strong>
                    </div>
                  </div>
                )}

                <div className="tc-info-row">
                  <span className="tc-info-row-icon">
                    <MapPin size={14} aria-hidden="true" />
                  </span>
                  <div className="tc-info-row-copy">
                    <span>Điểm tập kết</span>
                    <strong>{tripDetail?.meeting_point || "Đang cập nhật theo lịch trình"}</strong>
                    <button
                      type="button"
                      className="tc-chat-meta-link mt-1"
                      onClick={() => navigate(`/dashboard/trekking/${selectedTrip.tour_id}`)}
                    >
                      <span>Xem tuyến &amp; bản đồ</span>
                      <ChevronRight size={12} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Guide Card */}
              <div className="tc-info-section">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="tc-info-label">Hướng dẫn viên</h4>
                  <button
                    type="button"
                    className="tc-chat-meta-link"
                    onClick={() => setGuideModalOpen(true)}
                  >
                    Chi tiết
                  </button>
                </div>
                <GuideProfileCard
                  guide={tripDetail?.guide}
                  fallbackName={selectedTrip.guide_name}
                  fallbackPhone={selectedTrip.guide_phone}
                  compact
                />
              </div>

              {/* Organizer */}
              {(tripDetail?.vendor || tripDetail?.vendor_name) && (
                <div className="tc-info-section">
                  <h4 className="tc-info-label">Đơn vị tổ chức</h4>
                  <button
                    type="button"
                    onClick={openVendorProfile}
                    className="w-full rounded-xl border border-[#E5EAE5] bg-white p-2.5 flex items-center gap-2.5 text-left cursor-pointer hover:border-[#356B55]/50 transition-colors"
                  >
                    <VendorLogoAvatar
                      logoUrl={tripDetail?.vendor?.logo_url}
                      brandName={tripDetail?.vendor?.brand_name || tripDetail?.vendor_name || "Đơn vị tổ chức"}
                      sizeClass="w-9 h-9"
                      iconSize={16}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1">
                        <strong className="text-xs font-semibold text-[#26352E] truncate">
                          {tripDetail?.vendor?.brand_name || tripDetail?.vendor_name}
                        </strong>
                        {tripDetail?.vendor?.is_verified && (
                          <BadgeCheck size={13} className="text-[#356B55] shrink-0" aria-hidden="true" />
                        )}
                      </div>
                      <span className="text-xs text-[#356B55] font-medium">
                        Xem hồ sơ đơn vị ›
                      </span>
                    </div>
                  </button>
                </div>
              )}

              {/* Members */}
              <div className="tc-info-section">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="tc-info-label">Thành viên chuyến đi</h4>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#516159] tc-tabular">
                    <Users size={12} aria-hidden="true" />
                    <span>{selectedMemberCount}</span>
                  </span>
                </div>

                {Array.isArray(tripDetail?.customers) && tripDetail.customers.length > 0 ? (
                  <ul className="tc-member-list">
                    {tripDetail.customers.map((member) => (
                      <li key={member.id}>
                        <button
                          type="button"
                          onClick={() => openCustomerProfile(member)}
                          className="tc-member-item"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="tc-member-avatar">
                              {member.avatar_url ? (
                                <img src={resolveMediaUrl(member.avatar_url)} alt={member.name} />
                              ) : (
                                getInitials(member.name, "DK")
                              )}
                            </span>
                            <span className="text-xs font-medium text-[#26352E] truncate">
                              {member.name}
                            </span>
                          </div>
                          <span className="text-xs text-[#84918A] tc-tabular shrink-0">
                            {member.guests_count || 1} khách
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-[#84918A] m-0">
                    Đang cập nhật danh sách thành viên đoàn.
                  </p>
                )}
              </div>

              {/* BQL Emergency */}
              {tripDetail?.bql && (
                <div className="tc-info-section">
                  <button
                    type="button"
                    onClick={openBqlProfile}
                    className="w-full rounded-xl border border-[#F0DCC1] bg-[#FDF5E6] p-3 flex flex-col gap-1 text-left cursor-pointer hover:border-[#C98924] transition-colors"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#9A6717]">
                      <ShieldAlert size={13} aria-hidden="true" />
                      <span>{tripDetail.bql.role_label || "Trực Ban Kiểm Lâm"}</span>
                    </div>
                    <span className="text-xs text-[#516159]">{tripDetail.bql.name}</span>
                    {tripDetail.bql.sos_hotline && (
                      <span className="text-xs font-semibold text-[#A63C2B] tc-tabular">
                        SOS: {tripDetail.bql.sos_hotline}
                      </span>
                    )}
                  </button>
                </div>
              )}
            </div>

            <div className="tc-info-footer">
              <button
                type="button"
                className="tc-btn tc-btn-primary w-full"
                onClick={() => navigate("/dashboard/bookings")}
              >
                <CalendarDays size={14} aria-hidden="true" />
                <span>Xem chi tiết đơn đặt tour</span>
              </button>
            </div>
          </aside>
        </>
      )}

      {/* Image Lightbox */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
          role="dialog"
          aria-modal="true"
          aria-label="Xem ảnh phóng to"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setLightboxImage(null);
          }}
        >
          <div className="relative max-w-4xl max-h-[90dvh] flex flex-col items-center gap-3">
            <button
              type="button"
              className="tc-btn tc-btn-secondary tc-btn-icon"
              aria-label="Đóng xem ảnh"
              style={{ position: "absolute", top: -12, right: -12, borderRadius: 999 }}
              onClick={() => setLightboxImage(null)}
            >
              <X size={16} aria-hidden="true" />
            </button>
            <img
              src={lightboxImage.url}
              alt={lightboxImage.alt}
              className="max-w-full max-h-[85dvh] rounded-2xl object-contain shadow-2xl bg-white"
            />
          </div>
        </div>
      )}

      {/* Guide Detail Modal */}
      {guideModalOpen && selectedTrip && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          role="dialog"
          aria-modal="true"
          aria-labelledby="guide-modal-title"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setGuideModalOpen(false);
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E5EAE5] bg-white p-5 flex flex-col gap-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 id="guide-modal-title" className="text-base font-bold text-[#26352E] m-0">
                  Thông tin hướng dẫn viên
                </h2>
                <p className="text-xs text-[#84918A] m-0 truncate">
                  {selectedTrip.tour_title} · {formatTripDate(selectedTrip, tripDetail)}
                </p>
              </div>
              <button
                type="button"
                aria-label="Đóng thông tin hướng dẫn viên"
                className="tc-btn tc-btn-secondary tc-btn-icon"
                onClick={() => setGuideModalOpen(false)}
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>

            <GuideProfileCard
              guide={tripDetail?.guide}
              fallbackName={selectedTrip.guide_name}
              fallbackPhone={selectedTrip.guide_phone}
            />

            {tripDetail?.bql && (
              <div className="rounded-xl border border-[#F0DCC1] bg-[#FDF5E6] p-3 flex flex-col gap-1 text-xs">
                <strong className="text-[#9A6717]">
                  {tripDetail.bql.role_label || "Trực Ban Kiểm Lâm"}
                </strong>
                <span className="text-[#516159]">{tripDetail.bql.name}</span>
                {tripDetail.bql.sos_hotline && (
                  <span className="text-[#A63C2B] font-semibold tc-tabular">
                    Hotline SOS: {tripDetail.bql.sos_hotline}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Vendor / Member / BQL Profile Modal */}
      {profileModal && selectedTrip && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          role="dialog"
          aria-modal="true"
          aria-labelledby="profile-modal-title"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setProfileModal(null);
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E5EAE5] bg-white p-5 flex flex-col gap-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 id="profile-modal-title" className="text-base font-bold text-[#26352E] m-0">
                  {profileModal.title}
                </h2>
                <p className="text-xs text-[#84918A] m-0 truncate">
                  {selectedTrip.tour_title} · {formatTripDate(selectedTrip, tripDetail)}
                </p>
              </div>
              <button
                type="button"
                aria-label="Đóng thông tin"
                className="tc-btn tc-btn-secondary tc-btn-icon"
                onClick={() => setProfileModal(null)}
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>

            {profileModal.type === "vendor" && (
              <VendorProfileCard
                vendor={profileModal.vendor}
                fallbackName={tripDetail?.vendor_name}
                fallbackPhone={tripDetail?.vendor_phone}
              />
            )}

            {profileModal.type === "user" && (
              <MemberProfileCard member={profileModal.member} />
            )}

            {profileModal.type === "bql" && profileModal.bql && (
              <div className="rounded-xl border border-[#E5EAE5] bg-[#F7F8F5] p-4 flex flex-col gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <ShieldAlert size={18} className="text-[#356B55] shrink-0" aria-hidden="true" />
                  <div>
                    <strong className="text-sm text-[#26352E] block">
                      {profileModal.bql.name}
                    </strong>
                    <span className="text-xs font-medium text-[#356B55]">
                      {profileModal.bql.role_label || "Trực Ban Kiểm Lâm"}
                    </span>
                  </div>
                </div>
                {profileModal.bql.hotline && (
                  <div className="flex items-center justify-between pt-2 border-t border-[#E5EAE5]">
                    <span className="text-[#84918A]">Hotline trực ban</span>
                    <span className="font-semibold text-[#26352E] tc-tabular">
                      {profileModal.bql.hotline}
                    </span>
                  </div>
                )}
                {profileModal.bql.sos_hotline && (
                  <div className="flex items-center justify-between">
                    <span className="text-[#84918A]">Hotline SOS</span>
                    <span className="font-semibold text-[#A63C2B] tc-tabular">
                      {profileModal.bql.sos_hotline}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default UserTripChatPage;
