import React, { useEffect, useMemo, useRef, useState } from "react";
import { Award, CheckCircle2, Download, ExternalLink, Lock, Printer, Sparkles, X } from "lucide-react";
import { Link } from "react-router-dom";
import rewardService from "../../../services/rewardService";
import { buildBadgeCollectionProgress } from "../../../utils/certificateBadges";
import EcoCertificateCard, { exportCertificateToPdf } from "./EcoCertificateCard";

export default function CertificateModal({ isOpen, onClose, initialCertificateId = null }) {
  const [certificates, setCertificates] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [pdfMessage, setPdfMessage] = useState("");
  const certRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setLoading(true);
    setPdfMessage("");
    rewardService
      .fetchMyCertificates()
      .then((items) => {
        if (!active) return;
        const list = Array.isArray(items) ? items : [];
        setCertificates(list);
        const preferred =
          initialCertificateId != null
            ? list.find((c) => String(c.id) === String(initialCertificateId))
            : null;
        setSelected(preferred || list[0] || null);
      })
      .catch((error) => {
        console.warn("Could not fetch certificates:", error);
        if (!active) return;
        setCertificates([]);
        setSelected(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen, initialCertificateId]);

  const badgeProgress = useMemo(
    () => buildBadgeCollectionProgress(certificates),
    [certificates]
  );
  const unlockedBadgesCount = badgeProgress.filter((b) => b.unlocked).length;
  const totalCertPoints = useMemo(
    () => certificates.reduce((sum, c) => sum + Number(c?.reward_points || 0), 0),
    [certificates]
  );

  if (!isOpen) return null;

  const verifyOrigin = typeof window !== "undefined" ? window.location.origin : "";
  const verifyUrl = selected ? `${verifyOrigin}/verify/${selected.certificate_code}` : "";

  const handleDownloadPdf = async () => {
    if (!selected || !certRef.current || exportingPdf) return;
    setExportingPdf(true);
    setPdfMessage("");
    try {
      await exportCertificateToPdf(certRef.current, selected.certificate_code);
      setPdfMessage(`Đã tải file PDF chứng nhận ${selected.certificate_code}.`);
    } catch (error) {
      console.warn("PDF export failed, opening print dialog:", error);
      setPdfMessage("Trình duyệt chưa xuất trực tiếp được PDF, đã mở hộp thoại In / Lưu PDF.");
      if (typeof window !== "undefined") window.print();
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div
      className="sr-user-scope fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-5 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cert-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl overflow-hidden rounded-3xl bg-[#F9FBF8] shadow-2xl border border-[#DCE6DF]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#DCE6DF] bg-white px-5 sm:px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E7F4EC] text-[#1B5E3A]">
              <Award className="h-5 w-5" />
            </span>
            <div>
              <h2 id="cert-modal-title" className="text-base sm:text-lg font-bold text-[#1B3326] font-fraunces m-0">
                Chứng nhận điện tử Sơn Trà ReLoop
              </h2>
              <p className="text-xs text-[#5B6E63] m-0">
                Bộ sưu tập hành trình xanh · Xác thực QR thật · Xuất PDF chuẩn A4
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-full p-2 text-[#516159] hover:bg-[#EDF4EF] border-0 bg-transparent cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[82vh] overflow-y-auto p-4 sm:p-6 space-y-5">
          {loading ? (
            <p className="py-10 text-center text-sm text-[#516159]">Đang tải chứng nhận...</p>
          ) : certificates.length === 0 ? (
            <div className="rounded-2xl bg-white p-8 text-center border border-dashed border-[#C9D8CE]">
              <Award className="mx-auto mb-3 h-10 w-10 text-[#1B5E3A]/70" />
              <p className="text-base font-semibold text-[#1B3326] m-0">
                Bạn chưa có chứng nhận điện tử nào.
              </p>
              <p className="text-xs text-[#5B6E63] mt-1.5 mb-4 max-w-md mx-auto">
                Hoàn thành nhiệm vụ xanh hoặc hoạt động thu gom rác tại Sơn Trà để mở khóa huy hiệu sưu tầm và nhận chứng nhận điện tử có mã QR xác thực.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-left max-w-2xl mx-auto">
                {badgeProgress.map((badge) => (
                  <div
                    key={badge.id}
                    className="rounded-xl border border-[#E2EAE4] bg-[#F7FAF8] p-2.5 opacity-80"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#2E463A]">
                      <Lock className="h-3.5 w-3.5 text-[#7B8E82] shrink-0" />
                      <span className="truncate">{badge.label}</span>
                    </div>
                    <p className="mt-1 mb-0 text-[11px] text-[#6B7D72]">{badge.badgeTitle}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <>
              {/* Selector strip when user owns multiple certificates */}
              {certificates.length > 1 && (
                <div className="flex flex-wrap items-center gap-2">
                  {certificates.map((cert) => (
                    <button
                      key={cert.id}
                      type="button"
                      onClick={() => {
                        setSelected(cert);
                        setPdfMessage("");
                      }}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border cursor-pointer transition-colors ${
                        selected?.id === cert.id
                          ? "bg-[#1B5E3A] text-white border-[#1B5E3A]"
                          : "bg-white text-[#26352E] border-[#CFD8D0] hover:bg-[#E7F4EC]"
                      }`}
                    >
                      {cert.challenge_title} · {cert.certificate_code}
                    </button>
                  ))}
                </div>
              )}

              {/* Luxury Certificate Card */}
              {selected && (
                <EcoCertificateCard
                  ref={certRef}
                  certificate={selected}
                  verifyUrl={verifyUrl}
                />
              )}

              {/* Action Toolbar */}
              {selected && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3 border border-[#DCE6DF]">
                  <div className="flex flex-wrap items-center gap-3">
                    <Link
                      to={`/verify/${selected.certificate_code}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B5E3A] hover:underline no-underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> Mở trang xác thực công khai
                    </Link>
                    {pdfMessage && (
                      <span className="text-xs font-medium text-[#2E7D32]">{pdfMessage}</span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#C6D6CB] bg-white px-3.5 py-2 text-xs font-semibold text-[#1B3326] cursor-pointer hover:bg-[#F1F7F3]"
                    >
                      <Printer className="h-3.5 w-3.5" /> In chứng nhận
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadPdf}
                      disabled={exportingPdf}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B5E3A] px-4 py-2 text-xs font-semibold text-white border-0 cursor-pointer hover:bg-[#14472C] disabled:opacity-60"
                    >
                      <Download className="h-3.5 w-3.5" />
                      {exportingPdf ? "Đang xuất PDF..." : "Tải chứng nhận PDF"}
                    </button>
                  </div>
                </div>
              )}

              {/* Collectible Activity Badge Shelf */}
              <section className="rounded-2xl bg-white p-4 border border-[#DCE6DF] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#1B3326]">
                    <Sparkles className="h-4 w-4 text-[#C89B3C]" />
                    <span>Bộ sưu tập huy hiệu hành động xanh</span>
                  </div>
                  <span className="text-xs font-semibold text-[#1B5E3A]">
                    Đã mở khóa {unlockedBadgesCount}/{badgeProgress.length} · +{totalCertPoints.toLocaleString("vi-VN")} RE-Points
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {badgeProgress.map((badge) => (
                    <div
                      key={badge.id}
                      className={`rounded-xl p-3 border transition-colors ${
                        badge.unlocked
                          ? "bg-[#F3FAF5] border-[#B6DEC4]"
                          : "bg-[#F8FAF8] border-[#E4EAE6] opacity-75"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#1B3326]">{badge.label}</span>
                        {badge.unlocked ? (
                          <CheckCircle2 className="h-4 w-4 text-[#1B5E3A] shrink-0" />
                        ) : (
                          <Lock className="h-3.5 w-3.5 text-[#8A9B90] shrink-0" />
                        )}
                      </div>
                      <p className="mt-0.5 mb-1 text-[11px] font-semibold text-[#8D6719]">
                        {badge.badgeTitle}
                      </p>
                      <p className="m-0 text-[11px] text-[#5B6E63]">
                        {badge.unlocked
                          ? `${badge.count} chứng nhận · +${badge.totalPoints} pts`
                          : badge.shortDesc}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
