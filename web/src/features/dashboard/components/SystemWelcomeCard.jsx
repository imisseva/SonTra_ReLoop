import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Award,
  BadgeCheck,
  Building2,
  CalendarDays,
  Car,
  Check,
  ChevronDown,
  Clock,
  Compass,
  Copy,
  FileText,
  Languages,
  Mail,
  MapPin,
  Mountain,
  Phone,
  Route,
  ShieldCheck,
  Sparkles,
  Star,
  Ticket,
  Timer,
  TrendingUp,
  UserCheck,
  Users,
} from "lucide-react";
import "./SystemWelcomeCard.css";

const SYSTEM_BRAND = "SONTRARELOOP";
const DEFAULT_SUBTITLE = "Thông báo tự động từ hệ thống";
const DEFAULT_BADGE = "Thông báo tự động";
const EMPTY_CONTENT_FALLBACK = "Thông tin chuyến đi đang được cập nhật.";
const LOGO_SRC = "/assets/logoTH.webp";

export const isSystemWelcomeMessage = (message) =>
  Boolean(
    message &&
      (message.message_type === "system_message" ||
        message.sender_type === "system" ||
        message.sender_role === "system" ||
        message.is_departure_notice === true)
  );

export const parseSystemWelcomeContent = (rawContent) => {
  const content = String(rawContent || "").trim();
  if (!content) {
    return {
      customTitle: "",
      sections: [{ heading: "", body: EMPTY_CONTENT_FALLBACK }],
    };
  }

  const lines = content.split("\n");
  const startsWithNumberedSection =
    lines.length > 0 && /^\d+\.\s+/.test(lines[0].trim());
  const hasCustomTitle =
    !startsWithNumberedSection &&
    lines.length > 2 &&
    lines[0].trim().length > 0;
  const customTitle = hasCustomTitle ? lines[0].trim() : "";
  const bodyText = hasCustomTitle ? lines.slice(1).join("\n").trim() : content;

  const blocks = bodyText
    .split("\n\n")
    .map((block) => block.trim())
    .filter(Boolean);

  if (blocks.length === 0) {
    return {
      customTitle,
      sections: [{ heading: "", body: EMPTY_CONTENT_FALLBACK }],
    };
  }

  const sections = blocks.map((block) => {
    const blockLines = block.split("\n");
    const firstLine = blockLines[0].trim();
    const isHeading = /^\d+\.\s+/.test(firstLine);
    if (!isHeading || blockLines.length === 1) {
      return { heading: "", body: block };
    }
    return {
      heading: firstLine,
      body: blockLines.slice(1).join("\n").trim(),
    };
  });

  return { customTitle, sections };
};

export const formatSystemTimestamp = (message) => {
  const rawDate = message?.created_at;
  if (rawDate) {
    const date = new Date(rawDate);
    if (!Number.isNaN(date.getTime())) {
      const dd = String(date.getDate()).padStart(2, "0");
      const mm = String(date.getMonth() + 1).padStart(2, "0");
      const yyyy = date.getFullYear();
      const hh = String(date.getHours()).padStart(2, "0");
      const min = String(date.getMinutes()).padStart(2, "0");
      return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
    }
  }
  return message?.time_formatted ? String(message.time_formatted) : "";
};

const stripHeadingNumber = (heading) =>
  String(heading || "").replace(/^\d+\.\s+/, "").trim();

const normalizeKey = (value) =>
  String(value || "")
    .trim()
    .toLowerCase();

const detectSectionKind = (heading) => {
  const text = String(heading || "").trim();
  const lower = text.toLowerCase();
  if (/^1\.\s+/.test(text) || lower.includes("đơn đặt tour")) return "booking";
  if (/^2\.\s+/.test(text) || lower.includes("khởi hành")) return "schedule";
  if (/^3\.\s+/.test(text) || lower.includes("điểm tập trung")) return "meeting";
  if (/^4\.\s+/.test(text) || lower.includes("lịch trình")) return "itinerary";
  if (/^5\.\s+/.test(text) || lower.includes("hướng dẫn viên")) return "guide";
  return "generic";
};

const parseBulletLines = (body) =>
  String(body || "")
    .split("\n")
    .map((line) => line.replace(/^\s*[•\-*]\s*/, "").trim())
    .filter(Boolean)
    .map((raw) => {
      const match = raw.match(/^([^:]{2,40}):\s+(.+)$/);
      if (match) {
        return {
          label: match[1].trim(),
          value: match[2].trim(),
          raw,
        };
      }
      return { label: "", value: raw, raw };
    });

const parseBookingSection = (body, metadataOrderCode = "") => {
  const items = parseBulletLines(body);
  const data = {
    tourTitle: "",
    orderCode: "",
    difficulty: "",
    groupSize: "",
    notes: "",
    extraItems: [],
  };

  for (const item of items) {
    const key = normalizeKey(item.label);
    if (key === "hành trình" && !data.tourTitle) {
      data.tourTitle = item.value;
    } else if (
      (key.includes("mã đặt chỗ") || key.includes("mã lịch")) &&
      !data.orderCode
    ) {
      data.orderCode = item.value;
    } else if (key === "độ khó" && !data.difficulty) {
      data.difficulty = item.value;
    } else if (key === "quy mô đoàn" && !data.groupSize) {
      data.groupSize = item.value;
    } else if (key === "ghi chú" && !data.notes) {
      data.notes = item.value;
    } else {
      data.extraItems.push(item);
    }
  }

  if (!data.orderCode && metadataOrderCode) {
    data.orderCode = String(metadataOrderCode).trim();
  }

  return data;
};

const parseScheduleSection = (body) => {
  const items = parseBulletLines(body);
  const data = {
    startTime: "",
    endTime: "",
    departureDate: "",
    timezoneNote: "",
    duration: "",
    rawDepartureLine: "",
    extraItems: [],
  };

  for (const item of items) {
    const key = normalizeKey(item.label);
    if (!data.departureDate) {
      const fullMatch = item.raw.match(
        /Khởi hành lúc\s+(\d{1,2}:\d{2})\s+ngày\s+(\d{2}\/\d{2}\/\d{4})(?:\s*\(([^)]+)\))?(?:[^·]*·\s*Dự kiến kết thúc lúc\s*(\d{1,2}:\d{2}))?/i
      );
      if (fullMatch) {
        data.startTime = fullMatch[1];
        data.departureDate = fullMatch[2];
        data.timezoneNote = fullMatch[3] ? fullMatch[3].trim() : "";
        data.endTime = fullMatch[4] || "";
        data.rawDepartureLine = item.raw;
        continue;
      }
    }

    if (key === "ngày khởi hành" && !data.departureDate) {
      const dateMatch = item.value.match(
        /^(\d{2}\/\d{2}\/\d{4})(?:\s*\(([^)]+)\))?/
      );
      if (dateMatch) {
        data.departureDate = dateMatch[1];
        data.timezoneNote = dateMatch[2] ? dateMatch[2].trim() : "";
        data.rawDepartureLine = item.raw;
        continue;
      }
    }

    if (key === "thời lượng dự kiến" && !data.duration) {
      data.duration = item.value;
      continue;
    }

    data.extraItems.push(item);
  }

  return data;
};

const parseMeetingSection = (body) => {
  const items = parseBulletLines(body);
  const data = {
    location: "",
    transportation: "",
    extraItems: [],
  };

  for (const item of items) {
    const key = normalizeKey(item.label);
    if (!item.label && !data.location) {
      data.location = item.value;
    } else if (key === "di chuyển" && !data.transportation) {
      data.transportation = item.value;
    } else {
      data.extraItems.push(item);
    }
  }

  return data;
};

const parseItinerarySection = (body) => {
  const items = parseBulletLines(body);
  const data = {
    metrics: [],
    checkpoints: [],
    moreCount: 0,
    moreText: "",
    fallbackLines: [],
  };

  for (const item of items) {
    const cpMatch = item.raw.match(/^Trạm\s+(\d+)\s*:\s*(.+)$/i);
    if (cpMatch) {
      data.checkpoints.push({
        step: cpMatch[1],
        name: cpMatch[2].trim(),
      });
      continue;
    }

    const moreMatch = item.raw.match(/^\.{3}\s*và\s+(\d+)\s+(.+)$/i);
    if (moreMatch) {
      data.moreCount = Number(moreMatch[1]) || 0;
      data.moreText = moreMatch[2].trim();
      continue;
    }

    if (
      item.raw.toLowerCase().includes("cự ly") ||
      item.raw.toLowerCase().includes("độ cao tăng")
    ) {
      const parts = item.raw
        .split("·")
        .map((part) => part.trim())
        .filter(Boolean);
      data.metrics.push(...parts);
      continue;
    }

    data.fallbackLines.push(item);
  }

  return data;
};

const parseGuideSection = (body) => {
  const items = parseBulletLines(body);
  const data = {
    name: "",
    phone: "",
    email: "",
    license: "",
    languages: "",
    experience: "",
    rating: "",
    vendor: "",
    pendingLines: [],
    extraItems: [],
  };

  for (const item of items) {
    const key = normalizeKey(item.label);
    if (key === "họ tên" && !data.name) {
      data.name = item.value;
    } else if (key === "số điện thoại" && !data.phone) {
      data.phone = item.value;
    } else if (key === "email" && !data.email) {
      data.email = item.value;
    } else if (key === "số thẻ hdv" && !data.license) {
      data.license = item.value;
    } else if (key === "ngôn ngữ" && !data.languages) {
      data.languages = item.value;
    } else if (key === "kinh nghiệm" && !data.experience) {
      data.experience = item.value;
    } else if (key === "đánh giá" && !data.rating) {
      data.rating = item.value;
    } else if (key === "đơn vị phụ trách" && !data.vendor) {
      data.vendor = item.value;
    } else if (!item.label) {
      data.pendingLines.push(item.value);
    } else {
      data.extraItems.push(item);
    }
  }

  return data;
};

const getGuideInitials = (name) =>
  String(name || "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(-2)
    .map((word) => word[0]?.toUpperCase() || "")
    .join("") || "HD";

const sanitizePhoneHref = (phone) => String(phone || "").replace(/[^\d+]/g, "");

const isWideCard = (kind) =>
  kind === "meeting" ||
  kind === "itinerary" ||
  kind === "guide" ||
  kind === "generic";

function SectionHeader({ icon: Icon, title, aside = null }) {
  return (
    <div className="tc-sys-card-head">
      <div className="tc-sys-card-head-left">
        <span className="tc-sys-icon-badge" aria-hidden="true">
          <Icon size={14} strokeWidth={2} />
        </span>
        <h4 className="tc-sys-card-title">{title}</h4>
      </div>
      {aside && <div className="tc-sys-card-aside">{aside}</div>}
    </div>
  );
}

function ExtraItemsList({ items }) {
  if (!Array.isArray(items) || items.length === 0) return null;
  return (
    <ul className="tc-sys-extra-list">
      {items.map((item, idx) => (
        <li key={`${item.raw}-${idx}`} className="tc-sys-extra-item">
          {item.label ? (
            <>
              <span className="tc-sys-extra-label">{item.label}:</span>{" "}
              <span className="tc-sys-extra-val">{item.value}</span>
            </>
          ) : (
            <span className="tc-sys-extra-val">{item.value}</span>
          )}
        </li>
      ))}
    </ul>
  );
}

function BookingCodePill({ code, copied, onCopy, size = "md" }) {
  if (!code) return null;
  return (
    <button
      type="button"
      onClick={() => onCopy(code)}
      className={`tc-sys-code-pill ${size === "sm" ? "is-sm" : ""} ${copied ? "is-copied" : ""}`}
      title={copied ? "Đã sao chép mã đặt chỗ" : "Sao chép mã đặt chỗ"}
      aria-label={copied ? `Đã sao chép mã ${code}` : `Sao chép mã đặt chỗ ${code}`}
    >
      <span className="tc-sys-code-text">{code}</span>
      {copied ? (
        <Check size={12} aria-hidden="true" />
      ) : (
        <Copy size={12} aria-hidden="true" />
      )}
    </button>
  );
}

function BookingCard({ data, copied, onCopy }) {
  const hasRows =
    data.tourTitle || data.orderCode || data.difficulty || data.groupSize;

  return (
    <section className="tc-sys-section tc-sys-card-box" aria-label="Đơn đặt tour">
      <SectionHeader icon={Ticket} title="Đơn đặt tour" />
      {hasRows && (
        <dl className="tc-sys-kv-list">
          {data.tourTitle && (
            <div className="tc-sys-kv-row">
              <dt className="tc-sys-kv-label">Hành trình</dt>
              <dd className="tc-sys-kv-val is-strong">{data.tourTitle}</dd>
            </div>
          )}
          {data.orderCode && (
            <div className="tc-sys-kv-row">
              <dt className="tc-sys-kv-label">Mã đặt chỗ</dt>
              <dd className="tc-sys-kv-val">
                <BookingCodePill
                  code={data.orderCode}
                  copied={copied}
                  onCopy={onCopy}
                  size="sm"
                />
              </dd>
            </div>
          )}
          {data.difficulty && (
            <div className="tc-sys-kv-row">
              <dt className="tc-sys-kv-label">Độ khó</dt>
              <dd className="tc-sys-kv-val">
                <span className="tc-sys-soft-tag">
                  <Mountain size={11} aria-hidden="true" />
                  <span>{data.difficulty}</span>
                </span>
              </dd>
            </div>
          )}
          {data.groupSize && (
            <div className="tc-sys-kv-row">
              <dt className="tc-sys-kv-label">Quy mô đoàn</dt>
              <dd className="tc-sys-kv-val tc-sys-tabular">
                <span className="tc-sys-inline-icon">
                  <Users size={12} aria-hidden="true" />
                  <span>{data.groupSize}</span>
                </span>
              </dd>
            </div>
          )}
        </dl>
      )}
      {data.notes && (
        <div className="tc-sys-note-box">
          <FileText size={13} aria-hidden="true" />
          <span>
            <strong>Ghi chú:</strong> {data.notes}
          </span>
        </div>
      )}
      <ExtraItemsList items={data.extraItems} />
    </section>
  );
}

function ScheduleCard({ data }) {
  const timeRange =
    data.startTime && data.endTime
      ? `${data.startTime} – ${data.endTime}`
      : data.startTime || "";

  return (
    <section
      className="tc-sys-section tc-sys-card-box"
      aria-label="Thời gian khởi hành"
    >
      <SectionHeader icon={CalendarDays} title="Thời gian khởi hành" />

      {(timeRange || data.departureDate) ? (
        <div className="tc-sys-time-spotlight">
          {timeRange && (
            <div className="tc-sys-time-range tc-sys-tabular">{timeRange}</div>
          )}
          <div className="tc-sys-date-row tc-sys-tabular">
            {data.departureDate && (
              <span className="tc-sys-date-value">{data.departureDate}</span>
            )}
            {data.timezoneNote && (
              <span className="tc-sys-tz-tag">{data.timezoneNote}</span>
            )}
          </div>
        </div>
      ) : (
        data.rawDepartureLine && (
          <p className="tc-sys-plain">{data.rawDepartureLine}</p>
        )
      )}

      {data.duration && (
        <div className="tc-sys-meta-line">
          <Timer size={13} aria-hidden="true" />
          <span>
            Thời lượng dự kiến: <strong>{data.duration}</strong>
          </span>
        </div>
      )}

      <ExtraItemsList items={data.extraItems} />
    </section>
  );
}

function MeetingCard({ data }) {
  return (
    <section
      className="tc-sys-section tc-sys-card-box is-full"
      aria-label="Điểm tập trung"
    >
      <div className="tc-sys-meeting-layout">
        <div className="tc-sys-meeting-main">
          <span className="tc-sys-icon-badge is-lg" aria-hidden="true">
            <MapPin size={16} strokeWidth={2} />
          </span>
          <div className="tc-sys-meeting-copy">
            <h4 className="tc-sys-eyebrow">Điểm tập trung</h4>
            {data.location && (
              <p className="tc-sys-meeting-location">{data.location}</p>
            )}
          </div>
        </div>
        {data.transportation && (
          <span className="tc-sys-transport-chip">
            <Car size={13} aria-hidden="true" />
            <span>{data.transportation}</span>
          </span>
        )}
      </div>
      <ExtraItemsList items={data.extraItems} />
    </section>
  );
}

function ItineraryCard({ data }) {
  const [timelineExpanded, setTimelineExpanded] = useState(false);
  const hasMetrics = data.metrics.length > 0;
  const hasCheckpoints = data.checkpoints.length > 0;
  const totalStops = data.checkpoints.length + (data.moreCount || 0);

  return (
    <section
      className="tc-sys-section tc-sys-card-box is-full"
      aria-label="Timeline lịch trình"
    >
      <SectionHeader
        icon={Route}
        title="Timeline lịch trình"
        aside={
          hasMetrics ? (
            <div className="tc-sys-metric-pills">
              {data.metrics.map((metric, idx) => (
                <span key={`${metric}-${idx}`} className="tc-sys-metric-pill">
                  <TrendingUp size={11} aria-hidden="true" />
                  <span>{metric}</span>
                </span>
              ))}
            </div>
          ) : null
        }
      />

      {hasCheckpoints && (
        <>
          <button
            type="button"
            className="tc-sys-timeline-toggle"
            aria-expanded={timelineExpanded}
            onClick={() => setTimelineExpanded((prev) => !prev)}
          >
            <span>
              {timelineExpanded
                ? `Thu gọn ${totalStops} trạm lịch trình`
                : `Xem ${totalStops} trạm lịch trình`}
            </span>
            <ChevronDown
              size={15}
              className={`tc-sys-timeline-chevron ${timelineExpanded ? "is-open" : ""}`}
              aria-hidden="true"
            />
          </button>

          <div
            className={`tc-sys-timeline-collapse ${timelineExpanded ? "is-open" : ""}`}
            hidden={!timelineExpanded}
          >
            <ol className="tc-sys-timeline">
              {data.checkpoints.map((cp, idx) => (
                <li key={`${cp.step}-${cp.name}-${idx}`} className="tc-sys-timeline-item">
                  <span className="tc-sys-timeline-dot tc-sys-tabular" aria-hidden="true">
                    {cp.step}
                  </span>
                  <div className="tc-sys-timeline-content">
                    <span className="tc-sys-timeline-step">Trạm {cp.step}</span>
                    <span className="tc-sys-timeline-name">{cp.name}</span>
                  </div>
                </li>
              ))}
              {data.moreCount > 0 && (
                <li className="tc-sys-timeline-item is-more">
                  <span
                    className="tc-sys-timeline-dot is-more tc-sys-tabular"
                    aria-hidden="true"
                  >
                    +{data.moreCount}
                  </span>
                  <div className="tc-sys-timeline-content">
                    <span className="tc-sys-timeline-more">
                      và {data.moreCount} {data.moreText}
                    </span>
                  </div>
                </li>
              )}
            </ol>
          </div>
        </>
      )}

      {data.fallbackLines.length > 0 && (
        <div className="tc-sys-fallback-note">
          <Compass size={14} aria-hidden="true" />
          <div className="tc-sys-fallback-lines">
            {data.fallbackLines.map((line, idx) => (
              <span key={`${line.raw}-${idx}`}>{line.raw}</span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function GuideCard({ data }) {
  const hasGuide = Boolean(data.name);
  const phoneHref = sanitizePhoneHref(data.phone);
  const detailChips = [
    data.license && {
      key: "license",
      icon: ShieldCheck,
      label: `Thẻ HDV: ${data.license}`,
    },
    data.languages && {
      key: "languages",
      icon: Languages,
      label: data.languages,
    },
    data.experience && {
      key: "experience",
      icon: Award,
      label: `KN: ${data.experience}`,
    },
  ].filter(Boolean);

  return (
    <section
      className="tc-sys-section tc-sys-card-box is-full"
      aria-label="Hướng dẫn viên"
    >
      <SectionHeader icon={UserCheck} title="Hướng dẫn viên" />

      {hasGuide ? (
        <div className="tc-sys-guide-body">
          <div className="tc-sys-guide-head">
            <div className="tc-sys-guide-profile">
              <span className="tc-sys-guide-avatar" aria-hidden="true">
                {getGuideInitials(data.name)}
              </span>
              <div className="tc-sys-guide-identity">
                <div className="tc-sys-guide-name-row">
                  <strong className="tc-sys-guide-name">{data.name}</strong>
                  <BadgeCheck
                    size={15}
                    className="tc-sys-guide-verified"
                    aria-label="Đã xác minh"
                  />
                </div>
                {data.vendor && (
                  <span className="tc-sys-guide-vendor">
                    <Building2 size={12} aria-hidden="true" />
                    <span>{data.vendor}</span>
                  </span>
                )}
              </div>
            </div>

            {data.rating && (
              <span className="tc-sys-rating-pill tc-sys-tabular">
                <Star size={12} className="tc-sys-star-icon" aria-hidden="true" />
                <span>{data.rating}</span>
              </span>
            )}
          </div>

          {(data.phone || data.email) && (
            <div className="tc-sys-guide-contacts">
              {data.phone && (
                <a
                  href={phoneHref ? `tel:${phoneHref}` : undefined}
                  className="tc-sys-contact-item is-phone"
                >
                  <Phone size={13} aria-hidden="true" />
                  <span className="tc-sys-tabular">{data.phone}</span>
                </a>
              )}
              {data.email && (
                <a
                  href={`mailto:${data.email}`}
                  className="tc-sys-contact-item"
                >
                  <Mail size={13} aria-hidden="true" />
                  <span className="tc-sys-contact-truncate">{data.email}</span>
                </a>
              )}
            </div>
          )}

          {detailChips.length > 0 && (
            <div className="tc-sys-detail-chips">
              {detailChips.map(({ key, icon: Icon, label }) => (
                <span key={key} className="tc-sys-soft-tag">
                  <Icon size={12} aria-hidden="true" />
                  <span>{label}</span>
                </span>
              ))}
            </div>
          )}

          {data.pendingLines.length > 0 && (
            <ExtraItemsList
              items={data.pendingLines.map((line) => ({
                label: "",
                value: line,
                raw: line,
              }))}
            />
          )}
          <ExtraItemsList items={data.extraItems} />
        </div>
      ) : (
        <div className="tc-sys-guide-pending">
          <Clock size={14} aria-hidden="true" />
          <div className="tc-sys-guide-pending-copy">
            {(data.pendingLines.length > 0
              ? data.pendingLines
              : ["Thông tin hướng dẫn viên sẽ được cập nhật sau."]
            ).map((line, idx) => (
              <span key={`${line}-${idx}`}>{line}</span>
            ))}
          </div>
        </div>
      )}

      {!hasGuide && <ExtraItemsList items={data.extraItems} />}
    </section>
  );
}

function GenericSectionCard({ heading, body }) {
  const title = stripHeadingNumber(heading) || heading;
  const items = parseBulletLines(body);

  return (
    <section
      className="tc-sys-section tc-sys-card-box is-full"
      aria-label={title}
    >
      <SectionHeader icon={FileText} title={title} />
      {items.length > 1 ? (
        <ExtraItemsList items={items} />
      ) : (
        <p className="tc-sys-plain">{body}</p>
      )}
    </section>
  );
}

export function SystemWelcomeCard({ message }) {
  const [logoFailed, setLogoFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef(null);

  useEffect(() => {
    setLogoFailed(false);
  }, [message?.id]);

  useEffect(
    () => () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    },
    []
  );

  const handleCopyCode = (code) => {
    if (!code) return;
    if (
      typeof navigator !== "undefined" &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === "function"
    ) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopied(true);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopied(false), 1800);
  };

  const subtitle =
    message?.system_label || message?.sender_role_label || DEFAULT_SUBTITLE;
  const timestamp = formatSystemTimestamp(message);

  const { customTitle, sections, bookingData, scheduleData } = useMemo(() => {
    const parsed = parseSystemWelcomeContent(message?.content);
    const metadataCode = message?.metadata?.order_code || "";
    const enrichedSections = parsed.sections.map((section) => {
      if (!section.heading) {
        return { ...section, kind: "plain", data: null };
      }
      const kind = detectSectionKind(section.heading);
      if (kind === "booking") {
        return {
          ...section,
          kind,
          data: parseBookingSection(section.body, metadataCode),
        };
      }
      if (kind === "schedule") {
        return { ...section, kind, data: parseScheduleSection(section.body) };
      }
      if (kind === "meeting") {
        return { ...section, kind, data: parseMeetingSection(section.body) };
      }
      if (kind === "itinerary") {
        return { ...section, kind, data: parseItinerarySection(section.body) };
      }
      if (kind === "guide") {
        return { ...section, kind, data: parseGuideSection(section.body) };
      }
      return { ...section, kind: "generic", data: null };
    });

    const foundBooking = enrichedSections.find((s) => s.kind === "booking")?.data;
    const foundSchedule = enrichedSections.find(
      (s) => s.kind === "schedule"
    )?.data;

    return {
      customTitle: parsed.customTitle,
      sections: enrichedSections,
      bookingData: foundBooking || {
        orderCode: metadataCode ? String(metadataCode).trim() : "",
      },
      scheduleData: foundSchedule || null,
    };
  }, [message?.content, message?.metadata?.order_code]);

  const heroTourTitle = bookingData?.tourTitle || customTitle || "";
  const heroOrderCode = bookingData?.orderCode || "";
  const heroTimeText =
    scheduleData?.startTime && scheduleData?.endTime
      ? `${scheduleData.startTime} – ${scheduleData.endTime}`
      : scheduleData?.startTime || "";
  const heroDateLabel = [heroTimeText, scheduleData?.departureDate]
    .filter(Boolean)
    .join(" · ");
  const showHero = Boolean(heroTourTitle || heroOrderCode || heroDateLabel);
  const showCustomTitleSeparately = Boolean(
    customTitle && customTitle !== heroTourTitle
  );
  const structuredSections = sections.filter((s) => s.kind !== "plain");
  const plainSections = sections.filter((s) => s.kind === "plain");

  return (
    <article
      className="tc-sys-card"
      aria-label={`Thông báo tự động từ ${SYSTEM_BRAND}`}
    >
      <header className="tc-sys-header">
        <div className="tc-sys-logo-box">
          {!logoFailed ? (
            <img
              src={LOGO_SRC}
              alt={`Logo ${SYSTEM_BRAND}`}
              onError={() => setLogoFailed(true)}
            />
          ) : (
            <Compass size={18} aria-hidden="true" />
          )}
        </div>
        <div className="tc-sys-identity">
          <span className="tc-sys-brand">{SYSTEM_BRAND}</span>
          <span className="tc-sys-subtitle">{subtitle}</span>
        </div>
        <span className="tc-sys-badge">
          <Sparkles size={11} aria-hidden="true" />
          <span>{DEFAULT_BADGE}</span>
        </span>
      </header>

      <div className="tc-sys-body">
        {showCustomTitleSeparately && (
          <h3 className="tc-sys-title">{customTitle}</h3>
        )}

        {showHero && (
          <div className="tc-sys-hero">
            <div className="tc-sys-hero-top">
              {heroTourTitle && (
                <h3 className="tc-sys-hero-title">{heroTourTitle}</h3>
              )}
              {heroOrderCode && (
                <BookingCodePill
                  code={heroOrderCode}
                  copied={copied}
                  onCopy={handleCopyCode}
                />
              )}
            </div>

            {(heroDateLabel ||
              bookingData?.difficulty ||
              bookingData?.groupSize ||
              scheduleData?.duration) && (
              <div className="tc-sys-hero-chips">
                {heroDateLabel && (
                  <span className="tc-sys-chip is-primary tc-sys-tabular">
                    <CalendarDays size={12} aria-hidden="true" />
                    <span>{heroDateLabel}</span>
                  </span>
                )}
                {bookingData?.difficulty && (
                  <span className="tc-sys-chip">
                    <Mountain size={12} aria-hidden="true" />
                    <span>{bookingData.difficulty}</span>
                  </span>
                )}
                {bookingData?.groupSize && (
                  <span className="tc-sys-chip tc-sys-tabular">
                    <Users size={12} aria-hidden="true" />
                    <span>{bookingData.groupSize}</span>
                  </span>
                )}
                {scheduleData?.duration && (
                  <span className="tc-sys-chip tc-sys-tabular">
                    <Timer size={12} aria-hidden="true" />
                    <span>{scheduleData.duration}</span>
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {plainSections.map((section, idx) => (
          <p key={`plain-${idx}`} className="tc-sys-plain">
            {section.body}
          </p>
        ))}

        {structuredSections.length > 0 && (
          <div className="tc-sys-grid">
            {structuredSections.map((section, idx) => {
              const key = `${section.heading}-${idx}`;
              if (section.kind === "booking") {
                return (
                  <BookingCard
                    key={key}
                    data={section.data}
                    copied={copied}
                    onCopy={handleCopyCode}
                  />
                );
              }
              if (section.kind === "schedule") {
                return <ScheduleCard key={key} data={section.data} />;
              }
              if (section.kind === "meeting") {
                return <MeetingCard key={key} data={section.data} />;
              }
              if (section.kind === "itinerary") {
                return <ItineraryCard key={key} data={section.data} />;
              }
              if (section.kind === "guide") {
                return <GuideCard key={key} data={section.data} />;
              }
              return (
                <GenericSectionCard
                  key={key}
                  heading={section.heading}
                  body={section.body}
                />
              );
            })}
          </div>
        )}

        {timestamp && (
          <footer className="tc-sys-footer">
            <span className="tc-sys-footer-time tc-sys-tabular">
              <Clock size={12} aria-hidden="true" />
              <span>{timestamp}</span>
            </span>
            <span className="tc-sys-footer-brand">
              Hệ thống tự động · SonTra ReLoop
            </span>
          </footer>
        )}
      </div>
    </article>
  );
}

export default SystemWelcomeCard;
