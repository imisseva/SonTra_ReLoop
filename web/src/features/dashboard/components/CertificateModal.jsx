import React, { useEffect, useState } from "react";
import { Award, CheckCircle2, ExternalLink, Printer, X } from "lucide-react";
import { Link } from "react-router-dom";
import rewardService from "../../../services/rewardService";

export default function CertificateModal({ isOpen, onClose, initialCertificateId = null }) {
  const [certificates, setCertificates] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setLoading(true);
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

  if (!isOpen) return null;

  const verifyOrigin = typeof window !== "undefined" ? window.location.origin : "";
  const verifyUrl = selected ? `${verifyOrigin}/verify/${selected.certificate_code}` : "";

  return (
    <div
      className="sr-user-scope fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cert-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl border border-[#E5EAE5]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E5EAE5] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Award className="h-5 w-5 text-[#356B55]" />
            <h2 id="cert-modal-title" className="text-lg font-bold text-[#26352E] font-fraunces m-0">
              Chứng nhận điện tử Sơn Trà ReLoop
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-full p-1.5 text-[#516159] hover:bg-[#F7F8F5] border-0 bg-transparent cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[78vh] overflow-y-auto p-6 space-y-5">
          {loading ? (
            <p className="text-sm text-[#516159]">Đang tải chứng nhận...</p>
          ) : certificates.length === 0 ? (
            <div className="rounded-2xl bg-[#F7F8F5] p-6 text-center border border-dashed border-[#E5EAE5]">
              <Award className="mx-auto mb-2 h-8 w-8 text-[#516159]" />
              <p className="text-sm font-medium text-[#26352E] m-0">Bạn chưa có chứng nhận điện tử nào.</p>
              <p className="text-xs text-[#516159] mt-1 mb-0">
                Hoàn thành nhiệm vụ xanh hoặc hoạt động thu gom rác tại Sơn Trà để nhận chứng nhận điện tử có mã QR xác thực.
              </p>
            </div>
          ) : (
            <>
              {certificates.length > 1 && (
                <div className="flex flex-wrap gap-2">
                  {certificates.map((cert) => (
                    <button
                      key={cert.id}
                      type="button"
                      onClick={() => setSelected(cert)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border cursor-pointer transition-colors ${
                        selected?.id === cert.id
                          ? "bg-[#356B55] text-white border-[#356B55]"
                          : "bg-[#F7F8F5] text-[#26352E] border-[#CFD8D0] hover:bg-[#EBF3EF]"
                      }`}
                    >
                      {cert.certificate_code}
                    </button>
                  ))}
                </div>
              )}

              {selected && (
                <div className="rounded-2xl border-2 border-[#356B55]/25 bg-gradient-to-br from-[#FFFFFF] to-[#EBF3EF] p-6 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF3EF] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#356B55]">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Chứng nhận hành động xanh
                      </span>
                      <h3 className="mt-3 text-xl font-bold text-[#26352E] font-fraunces m-0">
                        {selected.challenge_title}
                      </h3>
                      <p className="mt-1 text-sm text-[#516159] m-0">
                        Cấp cho: <strong className="text-[#26352E]">{selected.customer_name}</strong>
                      </p>
                    </div>
                    <div className="rounded-xl bg-white p-2 border border-[#E5EAE5] text-center">
                      <img
                        src={`https://api.qrserver.com/v1/create-qr-code/?size=96x96&data=${encodeURIComponent(verifyUrl)}`}
                        alt={`QR ${selected.certificate_code}`}
                        className="h-20 w-20 block"
                      />
                      <span className="mt-1 block text-xs font-mono text-[#516159]">
                        {selected.certificate_code}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-[#E5EAE5]">
                    <div>
                      <span className="block text-xs text-[#516159]">Ngày cấp</span>
                      <strong className="text-sm text-[#26352E]">{selected.issued_date || "—"}</strong>
                    </div>
                    <div>
                      <span className="block text-xs text-[#516159]">RE-Points ghi nhận</span>
                      <strong className="text-sm text-[#356B55]">+{selected.reward_points || 0} điểm</strong>
                    </div>
                    {selected.trash_kg > 0 && (
                      <div>
                        <span className="block text-xs text-[#516159]">Rác đã thu gom</span>
                        <strong className="text-sm text-[#26352E]">{selected.trash_kg} kg</strong>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <Link
                      to={`/verify/${selected.certificate_code}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#356B55] hover:underline no-underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> Mở trang xác thực công khai
                    </Link>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#356B55] px-4 py-2 text-xs font-semibold text-white border-0 cursor-pointer hover:bg-[#2A5745]"
                    >
                      <Printer className="h-3.5 w-3.5" /> In / Lưu PDF
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
