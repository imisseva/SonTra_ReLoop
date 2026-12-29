import React, { useEffect, useRef, useState } from "react";
import { Award, CheckCircle2, Compass, Download, Printer, ShieldAlert } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import rewardService from "../../../services/rewardService";
import EcoCertificateCard, { exportCertificateToPdf } from "../../dashboard/components/EcoCertificateCard";

export default function CertificateVerifyPage() {
  const { code } = useParams();
  const [loading, setLoading] = useState(true);
  const [cert, setCert] = useState(null);
  const [error, setError] = useState("");
  const [exportingPdf, setExportingPdf] = useState(false);
  const [pdfMessage, setPdfMessage] = useState("");
  const certRef = useRef(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setPdfMessage("");
    rewardService
      .verifyCertificate(code)
      .then((data) => {
        if (!active) return;
        setCert(data);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.response?.data?.error || "Không tìm thấy chứng nhận điện tử hợp lệ.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [code]);

  const currentUrl = typeof window !== "undefined" ? window.location.href : "";

  const handleDownloadPdf = async () => {
    if (!cert || !certRef.current || exportingPdf) return;
    setExportingPdf(true);
    setPdfMessage("");
    try {
      await exportCertificateToPdf(certRef.current, cert.certificate_code);
      setPdfMessage(`Đã tải file PDF chứng nhận ${cert.certificate_code}.`);
    } catch (err) {
      console.warn("PDF export failed, opening print dialog:", err);
      setPdfMessage("Trình duyệt chưa xuất trực tiếp được PDF, đã mở hộp thoại In / Lưu PDF.");
      if (typeof window !== "undefined") window.print();
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F3F8F4] via-[#FAFBF8] to-[#EEF5F0] px-4 py-8 sm:py-12">
      <div className="mx-auto w-full max-w-5xl space-y-5">
        {loading ? (
          <div className="rounded-3xl bg-white p-12 text-center shadow-lg border border-[#DCE5DF]">
            <p className="text-sm text-[#4A514C] m-0">Đang xác thực chứng nhận {code}...</p>
          </div>
        ) : error || !cert?.is_valid ? (
          <div className="mx-auto max-w-lg rounded-3xl bg-white p-8 text-center shadow-xl border border-[#DCE5DF] space-y-3">
            <ShieldAlert className="mx-auto h-12 w-12 text-amber-600" />
            <h1 className="text-xl font-bold text-[#191C1A] font-fraunces m-0">
              Chứng nhận không hợp lệ
            </h1>
            <p className="text-sm text-[#4A514C] m-0">{error}</p>
            <Link
              to="/"
              className="inline-block mt-3 rounded-xl bg-[#1B5E3A] px-5 py-2.5 text-xs font-semibold text-white no-underline hover:bg-[#14472C]"
            >
              Về trang chủ Sơn Trà ReLoop
            </Link>
          </div>
        ) : (
          <>
            {/* Verification Status Banner */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white px-5 py-3.5 shadow-xs border border-[#CFE2D5]">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#E7F4EC] text-[#1B5E3A]">
                  <CheckCircle2 className="h-5 w-5" />
                </span>
                <div>
                  <div className="text-sm font-bold text-[#1B5E3A]">
                    Chứng nhận điện tử đã xác thực chính thức
                  </div>
                  <div className="text-xs text-[#5B6E63]">
                    Mã chứng nhận: <strong className="font-mono text-[#1B3326]">{cert.certificate_code}</strong> · Cấp ngày {cert.issued_date || "—"}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#C6D6CB] bg-white px-3.5 py-2 text-xs font-semibold text-[#1B3326] cursor-pointer hover:bg-[#F1F7F3]"
                >
                  <Printer className="h-3.5 w-3.5" /> In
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

            {pdfMessage && (
              <div className="rounded-xl bg-[#E7F4EC] px-4 py-2 text-xs font-medium text-[#1B5E3A]">
                {pdfMessage}
              </div>
            )}

            {/* Full Luxury Certificate */}
            <EcoCertificateCard
              ref={certRef}
              certificate={cert}
              verifyUrl={currentUrl}
            />

            {/* Encouraging footer CTA */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white px-5 py-3.5 border border-[#DCE5DF] text-xs text-[#516159]">
              <div className="flex items-center gap-2">
                <Award className="h-4 w-4 text-[#C89B3C]" />
                <span>
                  Khám phá thêm hành trình xanh tại Bán đảo Sơn Trà để sưu tầm trọn bộ huy hiệu &amp; tích lũy RE-Points.
                </span>
              </div>
              <Link
                to="/tour"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#E7F4EC] px-3.5 py-2 font-semibold text-[#1B5E3A] no-underline hover:bg-[#D4ECE0]"
              >
                <Compass className="h-3.5 w-3.5" /> Khám phá tour xanh
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
