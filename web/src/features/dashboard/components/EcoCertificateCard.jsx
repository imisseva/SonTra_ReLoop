import React, { forwardRef, useEffect, useState } from "react";
import { resolveCertificateMeta } from "../../../utils/certificateBadges";
import "./EcoCertificateCard.css";

/**
 * Xuất trực tiếp DOM của EcoCertificateCard ra file PDF khổ A4 ngang (297×210mm).
 * Sử dụng dynamic import để đảm bảo tương thích với SSR build và node --test.
 */
export async function exportCertificateToPdf(element, certificateCode = "SonTra-ReLoop") {
  if (!element) {
    throw new Error("Không tìm thấy khung chứng nhận để xuất PDF.");
  }

  if (typeof document !== "undefined" && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // ignore font loading failures
    }
  }

  const [{ toPng }, { jsPDF }] = await Promise.all([
    import("html-to-image"),
    import("jspdf"),
  ]);

  const dataUrl = await toPng(element, {
    cacheBust: false,
    pixelRatio: 2.25,
    backgroundColor: "#fdfbf4",
    skipAutoScale: true,
    filter: (node) => {
      if (node?.dataset?.pdfIgnore === "true") return false;
      return true;
    },
  });

  const pdf = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  pdf.addImage(dataUrl, "PNG", 0, 0, 297, 210, undefined, "FAST");
  const safeCode = String(certificateCode || "SonTra-ReLoop").replace(/[^a-zA-Z0-9_-]/g, "");
  pdf.save(`ChungNhan-SonTraReLoop-${safeCode}.pdf`);
  return true;
}

function CollectibleMedal({ title, subtitle, stars = 2, accent = "#1B5E3A", gold = "#C89B3C" }) {
  const starPositions =
    stars === 4
      ? [38, 52, 68, 82]
      : stars === 3
        ? [44, 60, 76]
        : stars === 2
          ? [51, 69]
          : [60];

  return (
    <svg
      viewBox="0 0 120 144"
      className="srl-cert-medal-svg"
      role="img"
      aria-label={`Huy hiệu ${title}`}
    >
      <defs>
        <linearGradient id="srlGoldRing" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#F5DE96" />
          <stop offset="48%" stopColor={gold} />
          <stop offset="100%" stopColor="#8D6719" />
        </linearGradient>
        <linearGradient id="srlMedalFace" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#2E7D32" />
          <stop offset="100%" stopColor={accent} />
        </linearGradient>
        <linearGradient id="srlRibbonL" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1B5E3A" />
          <stop offset="100%" stopColor="#123F27" />
        </linearGradient>
        <linearGradient id="srlRibbonR" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#2E7D32" />
          <stop offset="100%" stopColor="#1B5E3A" />
        </linearGradient>
      </defs>

      {/* Ribbons */}
      <path d="M40 84 L26 138 L46 126 L56 140 L58 88 Z" fill="url(#srlRibbonL)" />
      <path d="M80 84 L94 138 L74 126 L64 140 L62 88 Z" fill="url(#srlRibbonR)" />
      <path d="M44 92 L35 129" stroke="#E9C96B" strokeWidth="1.2" opacity="0.7" />
      <path d="M76 92 L85 129" stroke="#E9C96B" strokeWidth="1.2" opacity="0.7" />

      {/* Scalloped outer gold rim */}
      <circle cx="60" cy="54" r="46" fill="url(#srlGoldRing)" />
      <circle cx="60" cy="54" r="41" fill="none" stroke="#FFF4D2" strokeWidth="1.4" strokeDasharray="3 2.5" opacity="0.85" />
      <circle cx="60" cy="54" r="37" fill="url(#srlMedalFace)" />
      <circle cx="60" cy="54" r="33" fill="none" stroke="#F0D37B" strokeWidth="1.1" opacity="0.75" />

      {/* Center leaf & mountain emblem */}
      <path d="M39 58 L51 44 L59 53 L67 42 L81 58 Z" fill="#A9E0BE" opacity="0.35" />
      <path
        d="M60 29 C69 34, 71 45, 60 54 C49 45, 51 34, 60 29 Z"
        fill="#E9C96B"
      />
      <path d="M60 32 L60 52" stroke="#1B5E3A" strokeWidth="1.3" strokeLinecap="round" />

      {/* Subtitle */}
      <text
        x="60"
        y="64"
        textAnchor="middle"
        fill="#FFF8E2"
        fontSize="5.4"
        fontWeight="700"
        letterSpacing="0.35"
      >
        {String(subtitle || "GREEN EXPLORER").slice(0, 18)}
      </text>

      {/* Tier stars */}
      {starPositions.map((sx) => (
        <path
          key={sx}
          d={`M${sx} 71 l1.7 3.4 3.8 .5 -2.8 2.6 .7 3.7 -3.4 -1.8 -3.4 1.8 .7 -3.7 -2.8 -2.6 3.8 -.5 z`}
          fill="#F7DD8A"
        />
      ))}
    </svg>
  );
}

function RangerMascot() {
  return (
    <svg
      viewBox="0 0 120 132"
      className="srl-cert-mascot-svg"
      role="img"
      aria-label="Mascot Kiểm lâm Sơn Trà"
    >
      <defs>
        <linearGradient id="srlHillGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#B8DFC6" />
          <stop offset="100%" stopColor="#85C29D" />
        </linearGradient>
        <linearGradient id="srlHatGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#2F7A4A" />
          <stop offset="100%" stopColor="#1B5E3A" />
        </linearGradient>
        <linearGradient id="srlShirtGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#3B8A56" />
          <stop offset="100%" stopColor="#23663E" />
        </linearGradient>
      </defs>

      {/* Soft mint hill base */}
      <ellipse cx="60" cy="116" rx="46" ry="12" fill="url(#srlHillGrad)" opacity="0.65" />

      {/* Ranger legs */}
      <rect x="44" y="96" width="12" height="19" rx="5" fill="#4A5D4E" />
      <rect x="64" y="96" width="12" height="19" rx="5" fill="#4A5D4E" />
      <ellipse cx="48" cy="116" rx="8" ry="4" fill="#2A382E" />
      <ellipse cx="72" cy="116" rx="8" ry="4" fill="#2A382E" />

      {/* Body / Uniform */}
      <rect x="37" y="66" width="46" height="36" rx="14" fill="url(#srlShirtGrad)" />
      {/* Uniform collar & belt */}
      <path d="M51 66 L60 76 L69 66 Z" fill="#E7F4EC" />
      <rect x="37" y="90" width="46" height="6" rx="2" fill="#6E4E27" />
      <rect x="55" y="89" width="10" height="8" rx="1.5" fill="#E9C96B" />
      {/* Ranger badge pocket */}
      <circle cx="71" cy="79" r="3.5" fill="#E9C96B" />

      {/* Left arm waving */}
      <path
        d="M39 74 C27 72, 22 64, 24 55"
        fill="none"
        stroke="#2E7D32"
        strokeWidth="9"
        strokeLinecap="round"
      />
      <circle cx="24" cy="54" r="5.5" fill="#F4C7A1" />

      {/* Right arm holding green sprout */}
      <path
        d="M81 74 C92 75, 96 68, 95 60"
        fill="none"
        stroke="#2E7D32"
        strokeWidth="9"
        strokeLinecap="round"
      />
      <circle cx="95" cy="59" r="5.5" fill="#F4C7A1" />
      {/* Sprout */}
      <path d="M95 57 Q95 45 97 41" fill="none" stroke="#1B5E3A" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M96 46 C87 44, 86 35, 94 37 C97 38, 97 43, 96 46 Z" fill="#52B76A" />
      <path d="M97 44 C104 38, 109 44, 102 49 C99 51, 97 47, 97 44 Z" fill="#77D188" />

      {/* Head */}
      <circle cx="60" cy="48" r="20" fill="#F6CCA7" />
      {/* Ears */}
      <circle cx="40" cy="49" r="4.5" fill="#F0BE96" />
      <circle cx="80" cy="49" r="4.5" fill="#F0BE96" />
      {/* Friendly cheeks */}
      <ellipse cx="48" cy="53" rx="3.5" ry="2" fill="#E89A8A" opacity="0.55" />
      <ellipse cx="72" cy="53" rx="3.5" ry="2" fill="#E89A8A" opacity="0.55" />
      {/* Eyes */}
      <circle cx="53" cy="47" r="2.6" fill="#1F3328" />
      <circle cx="67" cy="47" r="2.6" fill="#1F3328" />
      <circle cx="53.9" cy="46.1" r="0.9" fill="#FFFFFF" />
      <circle cx="67.9" cy="46.1" r="0.9" fill="#FFFFFF" />
      {/* Warm smile */}
      <path d="M53 54 Q60 61 67 54" fill="none" stroke="#8C4E32" strokeWidth="2.1" strokeLinecap="round" />

      {/* Ranger Hat */}
      <ellipse cx="60" cy="34" rx="28" ry="6.5" fill="#174D30" />
      <path d="M40 33 C40 16, 48 11, 60 11 C72 11, 80 16, 80 33 Z" fill="url(#srlHatGrad)" />
      <rect x="40" y="29" width="40" height="4.5" rx="2" fill="#C89B3C" />
      {/* Leaf emblem on hat */}
      <path d="M60 17 C65 19, 66 25, 60 28 C54 25, 55 19, 60 17 Z" fill="#A9E0BE" />
    </svg>
  );
}

const EcoCertificateCard = forwardRef(function EcoCertificateCard(
  { certificate, verifyUrl = "" },
  ref
) {
  const [qrDataUrl, setQrDataUrl] = useState("");
  const meta = resolveCertificateMeta(certificate);
  const resolvedVerifyUrl =
    verifyUrl ||
    (typeof window !== "undefined" && certificate?.certificate_code
      ? `${window.location.origin}/verify/${certificate.certificate_code}`
      : `/verify/${certificate?.certificate_code || ""}`);

  useEffect(() => {
    let mounted = true;
    if (!resolvedVerifyUrl) return undefined;

    import("qrcode")
      .then((mod) => {
        const QRCode = mod.default || mod;
        return QRCode.toDataURL(resolvedVerifyUrl, {
          width: 180,
          margin: 1,
          errorCorrectionLevel: "M",
          color: {
            dark: "#1B5E3A",
            light: "#FFFFFF",
          },
        });
      })
      .then((url) => {
        if (mounted && url) setQrDataUrl(url);
      })
      .catch(() => {
        // Fallback handled silently in non-canvas environments
      });

    return () => {
      mounted = false;
    };
  }, [resolvedVerifyUrl]);

  if (!certificate) return null;

  const rewardPoints = Number(certificate.reward_points || 0);
  const trashKg = Number(certificate.trash_kg || 0);

  return (
    <div className="srl-cert-wrapper">
      <article
        ref={ref}
        className="srl-cert-card"
        aria-label={`Chứng nhận ${certificate.certificate_code}`}
      >
        {/* Subtle Son Tra Peninsula photograph blended into lower horizon */}
        <img
          src="/images/landing/hero-sontra.webp"
          alt=""
          aria-hidden="true"
          className="srl-cert-photo-bg"
          crossOrigin="anonymous"
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
        />

        {/* Decorative SVG Layer matching the reference image concept + Son Tra nature */}
        <svg
          className="srl-cert-deco-layer"
          viewBox="0 0 1122 793"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="srlCornerTopRight" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#2E7D32" />
              <stop offset="100%" stopColor="#174D30" />
            </linearGradient>
            <linearGradient id="srlCornerBottomLeft" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#256B3D" />
              <stop offset="100%" stopColor="#143D26" />
            </linearGradient>
            <linearGradient id="srlLeafGradA" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#7FD17A" />
              <stop offset="100%" stopColor="#2E7D32" />
            </linearGradient>
            <linearGradient id="srlLeafGradB" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#58B368" />
              <stop offset="100%" stopColor="#1B5E3A" />
            </linearGradient>
          </defs>

          {/* Soft mint sweeping waves (top-left & bottom-right) */}
          <path d="M0 0 L410 0 C320 140 165 215 0 265 Z" fill="#E7F4EC" opacity="0.88" />
          <path d="M0 0 L280 0 C220 95 110 145 0 175 Z" fill="#D5ECE0" opacity="0.65" />
          <path d="M1122 793 L640 793 C745 645 920 555 1122 500 Z" fill="#E7F4EC" opacity="0.88" />
          <path d="M1122 793 L790 793 C870 690 990 620 1122 585 Z" fill="#D5ECE0" opacity="0.6" />

          {/* Subtle Son Tra mountain silhouettes above footer */}
          <path
            d="M0 640 Q150 565 300 615 T620 595 T940 565 T1122 615 L1122 793 L0 793 Z"
            fill="#CFE6D8"
            opacity="0.28"
          />
          <path
            d="M0 675 Q200 615 390 660 T760 640 T1122 660 L1122 793 L0 793 Z"
            fill="#B7D9C4"
            opacity="0.22"
          />

          {/* Bold Forest Green Diagonal Corner Triangles (balanced to preserve footer legibility) */}
          <polygon points="878,0 1122,0 1122,258" fill="url(#srlCornerTopRight)" />
          <path d="M922,0 L1122,0 L1122,210 C1060,160 978,82 922,0 Z" fill="#3B9343" opacity="0.28" />

          <polygon points="0,636 0,793 172,793" fill="url(#srlCornerBottomLeft)" />
          <path d="M0,672 L0,793 L134,793 C98,748 46,704 0,672 Z" fill="#3B9343" opacity="0.26" />

          {/* Crisp Floating Botanical Leaves (top-right) */}
          <g transform="translate(904 140) rotate(-32) scale(0.88)">
            <path d="M0 0 C22 -24, 62 -20, 82 2 C60 22, 22 20, 0 0 Z" fill="url(#srlLeafGradA)" opacity="0.92" />
            <path d="M4 0 L76 2" stroke="#1B5E3A" strokeWidth="1.6" opacity="0.55" />
          </g>
          <g transform="translate(1022 76) rotate(26) scale(0.7)">
            <path d="M0 0 C22 -22, 58 -18, 76 2 C56 20, 20 18, 0 0 Z" fill="url(#srlLeafGradB)" opacity="0.9" />
          </g>
          <g transform="translate(1046 206) rotate(68) scale(0.55)">
            <path d="M0 0 C20 -20, 52 -16, 68 2 C50 18, 18 16, 0 0 Z" fill="#9DE098" opacity="0.88" />
          </g>

          {/* Crisp Floating Botanical Leaves (bottom-left corner only, clear of footer stats) */}
          <g transform="translate(46 664) rotate(-22) scale(0.72)">
            <path d="M0 0 C22 -24, 64 -20, 84 2 C60 24, 22 22, 0 0 Z" fill="url(#srlLeafGradA)" opacity="0.94" />
            <path d="M4 0 L78 2" stroke="#143D26" strokeWidth="1.5" opacity="0.5" />
          </g>
          <g transform="translate(24 726) rotate(28) scale(0.55)">
            <path d="M0 0 C20 -20, 54 -16, 70 2 C52 18, 18 16, 0 0 Z" fill="#8CD687" opacity="0.86" />
          </g>
          <g transform="translate(120 744) rotate(-42) scale(0.5)">
            <path d="M0 0 C20 -20, 54 -16, 70 2 C52 18, 18 16, 0 0 Z" fill="url(#srlLeafGradB)" opacity="0.88" />
          </g>
        </svg>

        {/* Fine gold double border */}
        <div className="srl-cert-inner-frame" aria-hidden="true" />

        {/* Main Content */}
        <div className="srl-cert-content">
          {/* Header: Official SonTra ReLoop Logo */}
          <header className="srl-cert-header">
            <img
              src="/assets/logoTH.png"
              alt="Logo Sơn Trà ReLoop"
              className="srl-cert-logo"
              crossOrigin="anonymous"
            />
            <div className="srl-cert-brand-text">
              <span className="srl-cert-brand-name">SonTra ReLoop</span>
              <span className="srl-cert-brand-tagline">Du lịch sinh thái tuần hoàn · Đà Nẵng</span>
            </div>
          </header>

          {/* Center Hero Row: Collectible Badge | Certificate Body | Ranger Mascot */}
          <div className="srl-cert-hero-row">
            <div className="srl-cert-side-col">
              <CollectibleMedal
                title={meta.displayBadgeTitle}
                subtitle={meta.category.badgeSubtitle}
                stars={meta.tier.stars}
                accent={meta.category.primaryColor}
                gold={meta.tier.goldColor}
              />
              <span className="srl-cert-tier-chip">★ {meta.tier.label}</span>
            </div>

            <div className="srl-cert-center">
              <h1 className="srl-cert-script-title">Chứng Nhận</h1>
              <div className="srl-cert-pill">
                <span>Vinh danh hành trình xanh Sơn Trà</span>
              </div>

              <p className="srl-cert-presented-to">Trân trọng trao tặng cho</p>
              <h2 className="srl-cert-recipient">{certificate.customer_name || "Du khách xanh"}</h2>
              <div className="srl-cert-name-rule" aria-hidden="true" />

              <p className="srl-cert-activity-line">
                {certificate.challenge_title}
                {certificate.tour_title ? (
                  <span className="srl-cert-activity-tour">· {certificate.tour_title}</span>
                ) : null}
              </p>
              <p className="srl-cert-message">
                {meta.congratulations} {meta.thankYouMessage}
              </p>
            </div>

            <div className="srl-cert-side-col">
              <RangerMascot />
              <span className="srl-cert-mascot-caption">Kiểm lâm Sơn Trà</span>
            </div>
          </div>

          {/* Footer: Real Metrics | Signature | Real QR Verification */}
          <footer className="srl-cert-footer">
            <div className="srl-cert-stats">
              <div className="srl-cert-stat">
                <span className="srl-cert-stat-label">RE-Points</span>
                <span className="srl-cert-stat-value">+{rewardPoints.toLocaleString("vi-VN")} điểm</span>
              </div>
              <div className="srl-cert-stat">
                <span className="srl-cert-stat-label">Ngày cấp</span>
                <span className="srl-cert-stat-value">{certificate.issued_date || "—"}</span>
              </div>
              <div className="srl-cert-stat">
                <span className="srl-cert-stat-label">Huy hiệu</span>
                <span className="srl-cert-stat-value">{meta.displayBadgeTitle}</span>
              </div>
              {trashKg > 0 && (
                <div className="srl-cert-stat">
                  <span className="srl-cert-stat-label">Rác thu gom</span>
                  <span className="srl-cert-stat-value">{trashKg} kg</span>
                </div>
              )}
            </div>

            <div className="srl-cert-signature-block">
              <svg
                viewBox="0 0 180 48"
                className="srl-cert-signature-svg"
                aria-hidden="true"
              >
                <path
                  d="M14 34 C26 10, 44 10, 38 30 C35 40, 56 18, 66 24 C74 28, 66 39, 78 33 C88 28, 94 14, 102 28 C108 38, 122 18, 134 26 C144 32, 152 24, 168 20"
                  fill="none"
                  stroke="#1B3D2C"
                  strokeWidth="2.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <div className="srl-cert-sign-line" />
              <span className="srl-cert-sign-title">Sơn Trà ReLoop</span>
              <span className="srl-cert-sign-sub">{meta.encouragingMotto}</span>
            </div>

            <div className="srl-cert-qr-box">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`Mã QR xác thực ${certificate.certificate_code}`}
                  className="srl-cert-qr-img"
                />
              ) : (
                <div
                  className="srl-cert-qr-img flex items-center justify-center rounded bg-[#F0F6F2] text-[10px] font-mono text-[#1B5E3A]"
                  aria-label={`QR ${certificate.certificate_code}`}
                >
                  QR
                </div>
              )}
              <span className="srl-cert-qr-code">{certificate.certificate_code}</span>
              <span className="srl-cert-qr-hint">Quét xác thực</span>
            </div>
          </footer>
        </div>
      </article>
    </div>
  );
});

export default EcoCertificateCard;
