import React, { useContext, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Award,
  Building2,
  Camera,
  CheckCircle2,
  FileCheck,
  Landmark,
  LogOut,
  Mail,
  Pencil,
  Phone,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { Link, useOutletContext } from "react-router-dom";
import { api } from "../../../lib/axios";
import { AppQueryClientContext, useSyncedQueryState } from "../../../lib/queryClient";
import { QUERY_TIERS, qk } from "../../../lib/queryKeys";
import { formatDisplayId } from "../../../services/vendorApplicationService";
import { extractErrorMessage } from "../../../utils/apiError";
import { resolveMediaUrl, uploadImageToSupabase } from "../../../utils/imageUpload";
import VendorAvatar from "../components/VendorAvatar";
import { PageHeader } from "../../../components/ui/SaasPrimitives";

const tabs = [
  { id: "profile", label: "1. Hồ sơ năng lực", icon: Building2 },
  { id: "documents", label: "2. Giấy phép kinh doanh", icon: FileCheck },
  { id: "esg", label: "3. Cam kết bảo tồn ESG 10%", icon: ShieldCheck },
];

const statuses = {
  approved: ["Đã phê duyệt", "sr-badge-moss"],
  pending_approval: ["Chờ thẩm định", "sr-badge-warn"],
  need_info: ["Yêu cầu bổ sung", "sr-badge-neutral"],
  rejected: ["Đã từ chối", "sr-badge-urgent"],
  suspended: ["Tạm đình chỉ", "sr-badge-urgent"],
  draft: ["Bản nháp", "sr-badge-neutral"],
};

const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const ALLOWED_LOGO_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

function Field({ label, value, icon: Icon }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-[var(--sr-text-muted)]">{label}</dt>
      <dd className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-[var(--sr-text-primary)]">
        {Icon && <Icon size={14} className="shrink-0 text-[var(--sr-text-muted)]" aria-hidden="true" />}
        <span className="break-words min-w-0">{value || "Chưa cập nhật"}</span>
      </dd>
    </div>
  );
}

function buildFormState(data) {
  return {
    brand_name: data?.brand_name || "",
    business_license_code: data?.business_license_code || "",
    phone: data?.phone || "",
    email: data?.email || data?.account_email || "",
    bank_name: data?.bank_name || "",
    bank_account_number: data?.bank_account_number || "",
    bank_account_holder: data?.bank_account_holder || "",
  };
}

export function VendorCompanyProfile() {
  const queryClient = useContext(AppQueryClientContext);
  const outletContext = useOutletContext() || {};
  const { setVendorInfo, handleLogout } = outletContext;
  const logoInputRef = useRef(null);

  const [profile, setProfile, profileQuery] = useSyncedQueryState(
    {
      queryKey: qk.vendorProfile(),
      queryFn: async ({ signal }) => {
        const res = await api.get("/vendors/profile/", { signal, timeout: 15000 });
        if (res.data?.status === "success" && res.data.data && typeof res.data.data === "object") {
          return res.data.data;
        }
        throw new Error("Invalid vendor profile payload");
      },
      ...QUERY_TIERS.PORTAL,
    },
    null
  );
  const [tab, setTab] = useState("profile");

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(() => buildFormState(profile));
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState("");
  const [removeLogo, setRemoveLogo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saveSuccess, setSaveSuccess] = useState("");

  useEffect(() => {
    if (profile && !editing) {
      setForm(buildFormState(profile));
    }
  }, [profile, editing]);

  const error =
    profileQuery.isError && profileQuery.data === undefined
      ? [401, 403].includes(profileQuery.error?.response?.status)
        ? "access"
        : "request"
      : null;

  const status = statuses[profile?.status];
  const activeLogoUrl = removeLogo ? "" : logoPreview || resolveMediaUrl(profile?.logo_url) || "";

  const resetDraft = (source = profile) => {
    setForm(buildFormState(source));
    setLogoFile(null);
    setLogoPreview("");
    setRemoveLogo(false);
    setSaveError("");
    if (logoInputRef.current) logoInputRef.current.value = "";
  };

  const handleStartEdit = () => {
    resetDraft(profile);
    setSaveSuccess("");
    setEditing(true);
  };

  const handleCancelEdit = () => {
    resetDraft(profile);
    setEditing(false);
  };

  const handleLogoChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_LOGO_TYPES.has(file.type)) {
      setSaveError("Vui lòng chọn ảnh logo định dạng PNG, JPG hoặc WebP.");
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      setSaveError("Ảnh logo không được vượt quá 2MB.");
      return;
    }
    setSaveError("");
    setSaveSuccess("");
    setLogoFile(file);
    setRemoveLogo(false);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setLogoPreview(reader.result);
    };
    reader.readAsDataURL(file);
    if (!editing) setEditing(true);
  };

  const handleRemoveLogo = () => {
    setLogoFile(null);
    setLogoPreview("");
    setRemoveLogo(true);
    setSaveError("");
    setSaveSuccess("");
    if (logoInputRef.current) logoInputRef.current.value = "";
    if (!editing) setEditing(true);
  };

  const syncLayoutVendorInfo = (updated) => {
    const initials = (updated.brand_name || "ST")
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase();
    const patch = {
      brand_name: updated.brand_name,
      logo_url: updated.logo_url || "",
      avatar_text: initials || "ST",
    };
    if (typeof setVendorInfo === "function") {
      setVendorInfo((prev) => ({ ...prev, ...patch }));
    }
    try {
      const cached = JSON.parse(localStorage.getItem("current_vendor_profile") || "null");
      if (cached && typeof cached === "object") {
        localStorage.setItem("current_vendor_profile", JSON.stringify({ ...cached, ...patch }));
      }
      if (updated.brand_name) {
        localStorage.setItem("user_name", updated.brand_name);
      }
    } catch {
      // Ignore storage errors
    }
  };

  const handleSave = async (event) => {
    event.preventDefault();
    const trimmedName = form.brand_name.trim();
    if (trimmedName.length < 2) {
      setSaveError("Tên doanh nghiệp cần ít nhất 2 ký tự.");
      return;
    }
    const bankName = form.bank_name.trim();
    const bankNumber = form.bank_account_number.trim();
    const bankHolder = form.bank_account_holder.trim();
    const bankFilled = [bankName, bankNumber, bankHolder].filter(Boolean).length;
    if (bankFilled > 0 && bankFilled < 3) {
      setSaveError("Vui lòng nhập đầy đủ Tên ngân hàng, Số tài khoản và Tên chủ tài khoản.");
      return;
    }

    setSaving(true);
    setSaveError("");
    setSaveSuccess("");

    const bankPayload = {
      bank_name: bankName,
      bank_account_number: bankNumber,
      bank_account_holder: bankHolder,
    };

    try {
      let res;
      if (logoFile) {
        const supaUrl = await uploadImageToSupabase(logoFile, "vendor-logos");
        if (supaUrl) {
          res = await api.patch(
            "/vendors/profile/",
            {
              brand_name: trimmedName,
              business_license_code: form.business_license_code.trim(),
              phone: form.phone.trim(),
              email: form.email.trim(),
              ...bankPayload,
              logo_url: supaUrl,
            },
            { timeout: 15000 }
          );
        } else {
          const body = new FormData();
          body.append("brand_name", trimmedName);
          body.append("business_license_code", form.business_license_code.trim());
          body.append("phone", form.phone.trim());
          body.append("email", form.email.trim());
          body.append("bank_name", bankName);
          body.append("bank_account_number", bankNumber);
          body.append("bank_account_holder", bankHolder);
          body.append("logo", logoFile);
          res = await api.patch("/vendors/profile/", body, {
            headers: { "Content-Type": "multipart/form-data" },
            timeout: 15000,
          });
        }
      } else {
        res = await api.patch(
          "/vendors/profile/",
          {
            brand_name: trimmedName,
            business_license_code: form.business_license_code.trim(),
            phone: form.phone.trim(),
            email: form.email.trim(),
            ...bankPayload,
            remove_logo: removeLogo,
          },
          { timeout: 15000 }
        );
      }

      const updated = res.data?.data;
      if (!updated) throw new Error("Không nhận được dữ liệu cập nhật từ máy chủ.");
      setProfile(updated);
      queryClient?.setQueryData(qk.vendorProfile(), updated);
      resetDraft(updated);
      setEditing(false);
      setSaveSuccess("Đã cập nhật hồ sơ doanh nghiệp và logo thương hiệu.");
      syncLayoutVendorInfo(updated);
    } catch (err) {
      setSaveError(extractErrorMessage(err, "Không thể cập nhật hồ sơ lúc này. Vui lòng thử lại."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="sr-page">
      <PageHeader
        eyebrow="Cổng đối tác"
        title="Hồ sơ doanh nghiệp"
        subtitle={
          profile
            ? `Mã hồ sơ: ${formatDisplayId(profile.id)} · Nộp ngày ${new Date(profile.created_at).toLocaleDateString("vi-VN")}`
            : "Quản lý thông tin pháp nhân, logo thương hiệu và cam kết vận hành"
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {profile && !editing ? (
              <button type="button" onClick={handleStartEdit} className="sr-btn sr-btn-primary">
                <Pencil size={15} aria-hidden="true" />
                <span>Chỉnh sửa hồ sơ</span>
              </button>
            ) : null}
            {typeof handleLogout === "function" && (
              <button
                type="button"
                onClick={handleLogout}
                className="sr-btn sr-btn-destructive-ghost"
              >
                <LogOut size={15} aria-hidden="true" />
                <span>Đăng xuất</span>
              </button>
            )}
          </div>
        }
      />

      {error === "access" ? (
        <div role="alert" className="sr-callout sr-callout-urgent">
          <div>
            <p>Vui lòng đăng nhập bằng tài khoản đối tác để xem hồ sơ.</p>
            <Link to="/partner/login" className="mt-2 inline-block font-semibold underline">
              Đăng nhập đối tác
            </Link>
          </div>
        </div>
      ) : error ? (
        <div role="alert" className="sr-callout sr-callout-urgent justify-between">
          <span>Không tải được hồ sơ doanh nghiệp.</span>
          <button
            type="button"
            className="sr-btn sr-btn-sm sr-btn-secondary"
            onClick={() => void profileQuery.refetch()}
          >
            Thử lại
          </button>
        </div>
      ) : !profile ? (
        <div className="sr-surface py-12 text-center text-sm text-[var(--sr-text-muted)]" role="status">
          Đang tải hồ sơ doanh nghiệp...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Company Summary Card (matching User Profile layout) */}
          <aside
            aria-label="Tóm tắt doanh nghiệp"
            className="lg:col-span-4 sr-surface flex flex-col gap-5 p-6"
          >
            <div className="flex flex-col items-center text-center gap-3">
              <VendorAvatar
                logoUrl={activeLogoUrl}
                brandName={form.brand_name || profile.brand_name}
                fallback={<Building2 size={28} />}
                className="w-20 h-20 rounded-2xl bg-[var(--sr-accent-soft)] text-[var(--sr-accent)] font-bold text-2xl flex items-center justify-center shrink-0 border border-[var(--sr-border)]"
                imgClassName="w-20 h-20 rounded-2xl object-cover bg-white border border-[var(--sr-border)] shrink-0"
              />
              <div className="min-w-0 w-full">
                <h2 className="m-0 text-lg font-semibold text-[var(--sr-text-primary)] truncate">
                  {profile.brand_name}
                </h2>
                {(profile.email || profile.account_email) && (
                  <p className="m-0 mt-0.5 text-xs text-[var(--sr-text-muted)] truncate">
                    {profile.email || profile.account_email}
                  </p>
                )}
              </div>
              {status && (
                <span className={`sr-badge ${status[1]}`}>
                  <span className="sr-badge-dot" aria-hidden="true" />
                  <span>{status[0]}</span>
                </span>
              )}

              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleLogoChange}
                className="hidden"
              />
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  disabled={saving}
                  className="sr-btn sr-btn-sm sr-btn-secondary"
                >
                  <Camera size={14} aria-hidden="true" />
                  <span>{activeLogoUrl ? "Đổi logo" : "Tải lên logo"}</span>
                </button>
                {activeLogoUrl && (
                  <button
                    type="button"
                    onClick={handleRemoveLogo}
                    disabled={saving}
                    className="sr-btn sr-btn-sm sr-btn-destructive-ghost"
                  >
                    <Trash2 size={14} aria-hidden="true" />
                    <span>Gỡ logo</span>
                  </button>
                )}
              </div>
              <p className="m-0 text-[11px] text-[var(--sr-text-muted)] leading-relaxed">
                Logo hiển thị trên danh sách tour &amp; cổng kiểm duyệt BQL (PNG/JPG/WebP, tối đa 2MB).
              </p>
            </div>

            <div className="border-t border-[var(--sr-border)] pt-4">
              <h3 className="m-0 mb-3 text-xs font-semibold uppercase tracking-wide text-[var(--sr-text-secondary)]">
                Thông tin nhanh
              </h3>
              <dl className="grid grid-cols-2 gap-2.5 m-0">
                <div className="rounded-xl border border-[var(--sr-border)] bg-[var(--sr-bg-page)] p-2.5">
                  <dt className="text-[11px] text-[var(--sr-text-muted)]">Mã hồ sơ</dt>
                  <dd className="m-0 mt-0.5 text-xs font-semibold text-[var(--sr-text-primary)] sr-tabular">
                    {formatDisplayId(profile.id)}
                  </dd>
                </div>
                <div className="rounded-xl border border-[var(--sr-border)] bg-[var(--sr-bg-page)] p-2.5">
                  <dt className="text-[11px] text-[var(--sr-text-muted)]">Đội ngũ HDV</dt>
                  <dd className="m-0 mt-0.5 text-xs font-semibold text-[var(--sr-text-primary)] sr-tabular">
                    {profile.guides_count || 0} người
                  </dd>
                </div>
                <div className="col-span-2 rounded-xl border border-[var(--sr-border)] bg-[var(--sr-bg-page)] p-2.5">
                  <dt className="text-[11px] text-[var(--sr-text-muted)]">Địa bàn tác nghiệp</dt>
                  <dd className="m-0 mt-0.5 text-xs font-semibold text-[var(--sr-text-primary)]">
                    Bán đảo Sơn Trà, Đà Nẵng
                  </dd>
                </div>
              </dl>
            </div>
          </aside>

          {/* Right Detail & Tabs Column */}
          <div className="lg:col-span-8 flex flex-col gap-5 min-w-0">
            {saveSuccess && (
              <div role="status" className="sr-callout sr-callout-moss items-center">
                <CheckCircle2 size={16} className="shrink-0" aria-hidden="true" />
                <span>{saveSuccess}</span>
              </div>
            )}

            {saveError && (
              <div role="alert" className="sr-callout sr-callout-urgent items-center">
                <AlertTriangle size={16} className="shrink-0" aria-hidden="true" />
                <span>{saveError}</span>
              </div>
            )}

            {profile.rejection_reason && (
              <div className="sr-callout sr-callout-warn">
                <AlertTriangle size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <strong className="block">Ghi chú thẩm định từ BQL</strong>
                  <span>{profile.rejection_reason}</span>
                </div>
              </div>
            )}

            <div role="tablist" aria-label="Các phần của hồ sơ" className="sr-tabs">
              {tabs.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  onClick={() => setTab(id)}
                  className={`sr-tab flex items-center gap-2 ${tab === id ? "is-selected" : ""}`}
                >
                  <Icon size={14} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {tab === "profile" && (
              <div className="flex flex-col gap-5">
                {editing ? (
                  <form onSubmit={handleSave} className="sr-surface space-y-5">
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="sr-h2 flex items-center gap-2 m-0">
                        <Building2 size={16} className="text-[var(--sr-accent)]" aria-hidden="true" />
                        <span>Chỉnh sửa thông tin doanh nghiệp &amp; logo</span>
                      </h3>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <label className="block text-xs font-semibold text-[var(--sr-text-secondary)]">
                        <span>Tên doanh nghiệp chính thức</span>
                        <input
                          type="text"
                          required
                          minLength={2}
                          value={form.brand_name}
                          onChange={(e) => setForm((prev) => ({ ...prev, brand_name: e.target.value }))}
                          className="sr-input mt-1.5"
                        />
                      </label>

                      <label className="block text-xs font-semibold text-[var(--sr-text-secondary)]">
                        <span>Mã số thuế / GPKD</span>
                        <input
                          type="text"
                          value={form.business_license_code}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, business_license_code: e.target.value }))
                          }
                          className="sr-input mt-1.5"
                        />
                      </label>

                      <label className="block text-xs font-semibold text-[var(--sr-text-secondary)]">
                        <span>Hotline đại diện</span>
                        <input
                          type="tel"
                          value={form.phone}
                          onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
                          className="sr-input mt-1.5"
                        />
                      </label>

                      <label className="block text-xs font-semibold text-[var(--sr-text-secondary)]">
                        <span>Email liên hệ doanh nghiệp</span>
                        <input
                          type="email"
                          value={form.email}
                          onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                          className="sr-input mt-1.5"
                        />
                      </label>
                    </div>

                    <div className="border-t border-[var(--sr-border)] pt-4 space-y-3">
                      <h4 className="m-0 text-xs font-semibold uppercase tracking-wide text-[var(--sr-text-secondary)] flex items-center gap-1.5">
                        <Landmark size={14} className="text-[var(--sr-accent)]" aria-hidden="true" />
                        <span>Tài khoản ngân hàng nhận quyết toán</span>
                      </h4>
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <label className="block text-xs font-semibold text-[var(--sr-text-secondary)]">
                          <span>Tên ngân hàng</span>
                          <input
                            type="text"
                            placeholder="VD: Vietcombank, MB Bank..."
                            value={form.bank_name}
                            onChange={(e) => setForm((prev) => ({ ...prev, bank_name: e.target.value }))}
                            className="sr-input mt-1.5"
                          />
                        </label>
                        <label className="block text-xs font-semibold text-[var(--sr-text-secondary)]">
                          <span>Số tài khoản</span>
                          <input
                            type="text"
                            placeholder="VD: 0123456789"
                            value={form.bank_account_number}
                            onChange={(e) =>
                              setForm((prev) => ({ ...prev, bank_account_number: e.target.value }))
                            }
                            className="sr-input mt-1.5"
                          />
                        </label>
                        <label className="block text-xs font-semibold text-[var(--sr-text-secondary)]">
                          <span>Tên chủ tài khoản</span>
                          <input
                            type="text"
                            placeholder="VD: CONG TY SON TRA XANH"
                            value={form.bank_account_holder}
                            onChange={(e) =>
                              setForm((prev) => ({ ...prev, bank_account_holder: e.target.value }))
                            }
                            className="sr-input mt-1.5"
                          />
                        </label>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--sr-border)] pt-4">
                      <button
                        type="button"
                        onClick={handleCancelEdit}
                        disabled={saving}
                        className="sr-btn sr-btn-secondary"
                      >
                        Hủy
                      </button>
                      <button type="submit" disabled={saving} className="sr-btn sr-btn-primary">
                        {saving ? "Đang lưu..." : "Lưu thay đổi"}
                      </button>
                    </div>
                  </form>
                ) : (
                  <section className="sr-surface">
                    <h3 className="sr-h2 mb-4 flex items-center gap-2">
                      <Building2 size={16} className="text-[var(--sr-accent)]" aria-hidden="true" />
                      <span>Thông tin pháp nhân doanh nghiệp</span>
                    </h3>
                    <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <Field label="Tên doanh nghiệp chính thức" value={profile.brand_name} />
                      <Field label="Mã số thuế / GPKD" value={profile.business_license_code} />
                      <Field label="Hotline đại diện" value={profile.phone} icon={Phone} />
                      <Field
                        label="Email tài khoản đối tác"
                        value={profile.email || profile.account_email}
                        icon={Mail}
                      />
                    </dl>
                  </section>
                )}

                <section className="sr-surface">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="sr-h2 m-0 flex items-center gap-2">
                      <Landmark size={16} className="text-[var(--sr-accent)]" aria-hidden="true" />
                      <span>Tài khoản ngân hàng nhận quyết toán</span>
                    </h3>
                    {!editing && !profile.bank_details_complete && (
                      <button
                        type="button"
                        onClick={handleStartEdit}
                        className="sr-btn sr-btn-sm sr-btn-secondary"
                      >
                        Cập nhật STK
                      </button>
                    )}
                  </div>
                  <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <Field label="Ngân hàng" value={profile.bank_name} icon={Landmark} />
                    <Field label="Số tài khoản" value={profile.bank_account_number} />
                    <Field label="Chủ tài khoản" value={profile.bank_account_holder} />
                  </dl>
                </section>

                <section className="sr-surface">
                  <h3 className="sr-h2 mb-4 flex items-center gap-2">
                    <Award size={16} className="text-[var(--sr-accent)]" aria-hidden="true" />
                    <span>Năng lực tổ chức &amp; Đội ngũ thực địa</span>
                  </h3>
                  <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <Field
                      label="Đội ngũ hướng dẫn viên"
                      value={`${profile.guides_count || 0} hướng dẫn viên`}
                    />
                    <Field label="Địa bàn tác nghiệp" value="Bán đảo Sơn Trà, Đà Nẵng" />
                    <Field label="Trạng thái xác minh" value={status?.[0] || "Đang hoạt động"} />
                  </dl>
                </section>
              </div>
            )}

            {tab === "documents" && (
              <section className="sr-surface">
                <h3 className="sr-h2 mb-4 flex items-center gap-2">
                  <FileCheck size={16} className="text-[var(--sr-accent)]" aria-hidden="true" />
                  <span>Giấy phép kinh doanh lữ hành</span>
                </h3>
                <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field label="Tên doanh nghiệp" value={profile.brand_name} />
                  <Field label="Mã số thuế / GPKD" value={profile.business_license_code} />
                </dl>
                <p className="mt-4 text-xs text-[var(--sr-text-muted)]">
                  Bản sao giấy phép đã được lưu trữ trên hệ thống thẩm định của Ban Quản lý Bán đảo Sơn Trà.
                </p>
              </section>
            )}

            {tab === "esg" && (
              <div className="flex flex-col gap-4">
                <div className="sr-callout sr-callout-moss flex-col gap-1">
                  <strong className="flex items-center gap-2">
                    <ShieldCheck size={16} aria-hidden="true" />
                    <span>Quỹ bảo tồn Sơn Trà 10%</span>
                  </strong>
                  <p className="text-xs">
                    Một phần doanh thu từ mỗi đơn đặt hợp lệ được tự động trích vào quỹ bảo tồn hệ sinh thái và cứu hộ bán đảo Sơn Trà.
                  </p>
                </div>
                <div className="sr-surface">
                  <h4 className="font-semibold text-[var(--sr-text-primary)]">
                    An toàn rừng &amp; Giảm rác thải nhựa
                  </h4>
                  <p className="mt-1 text-xs text-[var(--sr-text-secondary)]">
                    Hướng dẫn du khách tuân thủ quy định an toàn thực địa, giữ khoảng cách với động vật hoang dã và thu gom rác sau mỗi chuyến đi.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default VendorCompanyProfile;
