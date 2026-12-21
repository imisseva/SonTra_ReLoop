import React, { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle, HeartHandshake, Lock, ShieldAlert, User, X } from "lucide-react";
import authService from "../../auth/api/authService";
import { resolveMediaUrl, uploadImageToSupabase } from "../../../utils/imageUpload";
import AvatarPickerView from "./AvatarPickerView";
import { AvatarCropView } from "./AvatarCropModal";

// Bộ sưu tập 6 avatar linh vật Sơn Trà
const PRESET_AVATARS = [
  {
    id: "vooc",
    name: "Voọc chà vá",
    role: "Nữ hoàng linh trưởng",
    url: "https://images.unsplash.com/photo-1540573133985-87b6da6d54a9?auto=format&fit=crop&w=200&q=80",
  },
  {
    id: "eagle",
    name: "Đại bàng biển",
    role: "Chúa tể bầu trời",
    url: "https://images.unsplash.com/photo-1611689342806-0863700ce1e4?auto=format&fit=crop&w=200&q=80",
  },
  {
    id: "banyan",
    name: "Cây đa ngàn năm",
    role: "Linh hồn Sơn Trà",
    url: "https://images.unsplash.com/photo-1513836279014-a89f7a76ae86?auto=format&fit=crop&w=200&q=80",
  },
  {
    id: "turtle",
    name: "Rùa biển Bãi Bắc",
    role: "Sứ giả đại dương",
    url: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=200&q=80",
  },
  {
    id: "coral",
    name: "San hô Hòn Sụp",
    role: "Rạn ngọc sinh thái",
    url: "https://images.unsplash.com/photo-1546026423-cc4642628d2b?auto=format&fit=crop&w=200&q=80",
  },
  {
    id: "ranger",
    name: "Kiểm lâm Sơn Trà",
    role: "Người gác rừng",
    url: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80",
  },
];

const TAB_ORDER = ["basic", "safety", "security"];

function buildInitialFormData(currentUser) {
  return {
    name: currentUser?.name || "",
    phone: currentUser?.phone || "",
    avatar_url: currentUser?.avatar_url || "",
    emergency_contact_name:
      currentUser?.emergency_contact_name ||
      currentUser?.raw_user_meta_data?.emergency_contact_name ||
      "",
    emergency_contact_phone:
      currentUser?.emergency_contact_phone ||
      currentUser?.raw_user_meta_data?.emergency_contact_phone ||
      "",
    date_of_birth: currentUser?.date_of_birth || "",
    height_cm: currentUser?.height_cm ?? "",
    weight_kg: currentUser?.weight_kg ?? "",
    fitness_level: currentUser?.fitness_level || "",
    medical_notes:
      currentUser?.medical_notes || currentUser?.raw_user_meta_data?.medical_notes || "",
    old_password: "",
    new_password: "",
    confirm_password: "",
  };
}

export default function ProfileEditModal({ isOpen, onClose, currentUser, onProfileUpdated }) {
  const [activeTab, setActiveTab] = useState("basic"); // 'basic' | 'safety' | 'security'
  const [tabDirection, setTabDirection] = useState("none"); // 'none' | 'forward' | 'back'
  const [modalView, setModalView] = useState("profile"); // 'profile' | 'avatar_picker' | 'avatar_crop'
  const [viewDirection, setViewDirection] = useState("none"); // 'none' | 'forward' | 'back'
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [isLocalFile, setIsLocalFile] = useState(false);
  const [cropDraft, setCropDraft] = useState({ src: "", isExternalUrl: false });
  const [formData, setFormData] = useState(() => buildInitialFormData(currentUser));
  const avatarBlobRef = useRef(null);

  const resetDraft = useCallback(() => {
    setFormData(buildInitialFormData(currentUser));
    setActiveTab("basic");
    setTabDirection("none");
    setModalView("profile");
    setViewDirection("none");
    setErrorMsg("");
    setSuccessMsg("");
    setIsLocalFile(false);
    setCropDraft({ src: "", isExternalUrl: false });
    avatarBlobRef.current = null;
  }, [currentUser]);

  const navigateView = useCallback((nextView, direction = "forward") => {
    setViewDirection(direction);
    setModalView(nextView);
  }, []);

  const handleSelectTab = useCallback(
    (nextTab) => {
      if (nextTab === activeTab) return;
      const currentIdx = TAB_ORDER.indexOf(activeTab);
      const nextIdx = TAB_ORDER.indexOf(nextTab);
      setTabDirection(nextIdx >= currentIdx ? "forward" : "back");
      setActiveTab(nextTab);
    },
    [activeTab]
  );

  useEffect(() => {
    if (isOpen && currentUser) {
      resetDraft();
    }
  }, [isOpen, currentUser, resetDraft]);

  const handleCloseModal = useCallback(() => {
    if (loading) return;
    resetDraft();
    onClose();
  }, [loading, onClose, resetDraft]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key !== "Escape" || loading) return;
      if (modalView === "avatar_crop") {
        navigateView("avatar_picker", "back");
      } else if (modalView === "avatar_picker") {
        navigateView("profile", "back");
      } else {
        handleCloseModal();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, loading, modalView, handleCloseModal, navigateView]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSelectPreset = (url) => {
    setFormData((prev) => ({ ...prev, avatar_url: url }));
    setIsLocalFile(false);
    avatarBlobRef.current = null;
    setErrorMsg("");
    navigateView("profile", "back");
  };

  const handleRemoveAvatar = () => {
    setFormData((prev) => ({ ...prev, avatar_url: "" }));
    setIsLocalFile(false);
    avatarBlobRef.current = null;
    setErrorMsg("");
    navigateView("profile", "back");
  };

  const handlePickLocalFile = (dataUrl) => {
    setCropDraft({ src: dataUrl, isExternalUrl: false });
    navigateView("avatar_crop", "forward");
  };

  const handleSubmitImageUrl = (url) => {
    setCropDraft({ src: url, isExternalUrl: true });
    navigateView("avatar_crop", "forward");
  };

  const handleConfirmCrop = ({ dataUrl, blob, isExternalDirect }) => {
    if (isExternalDirect) {
      avatarBlobRef.current = null;
      setIsLocalFile(false);
    } else {
      avatarBlobRef.current = blob || null;
      setIsLocalFile(Boolean(blob));
    }
    setFormData((prev) => ({ ...prev, avatar_url: dataUrl }));
    setErrorMsg("");
    navigateView("profile", "back");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!formData.name.trim()) {
      setActiveTab("basic");
      setErrorMsg("Vui lòng nhập họ và tên.");
      return;
    }

    if (formData.new_password) {
      if (formData.new_password.length < 8) {
        setActiveTab("security");
        setErrorMsg("Mật khẩu mới phải có ít nhất 8 ký tự.");
        return;
      }
      if (formData.new_password !== formData.confirm_password) {
        setActiveTab("security");
        setErrorMsg("Mật khẩu xác nhận không khớp với mật khẩu mới.");
        return;
      }
      if (!formData.old_password) {
        setActiveTab("security");
        setErrorMsg("Vui lòng nhập mật khẩu hiện tại để xác nhận đổi mật khẩu.");
        return;
      }
    }

    if (formData.phone && !/^\+?[0-9]{9,15}$/.test(formData.phone.replace(/[\s\-\.]/g, ""))) {
      setActiveTab("basic");
      setErrorMsg("Số điện thoại không hợp lệ (từ 9 đến 15 chữ số).");
      return;
    }

    setLoading(true);
    try {
      let nextAvatarUrl = (formData.avatar_url || "").trim();
      if (isLocalFile && avatarBlobRef.current) {
        const supaUrl = await uploadImageToSupabase(avatarBlobRef.current, "avatars");
        if (supaUrl) {
          nextAvatarUrl = supaUrl;
        }
      }

      const payload = {
        name: formData.name.trim(),
        phone: formData.phone.trim() || null,
        avatar_url: nextAvatarUrl,
        emergency_contact_name: formData.emergency_contact_name.trim(),
        emergency_contact_phone: formData.emergency_contact_phone.trim(),
        date_of_birth: formData.date_of_birth || null,
        height_cm: formData.height_cm === "" ? null : Number(formData.height_cm),
        weight_kg: formData.weight_kg === "" ? null : Number(formData.weight_kg),
        fitness_level: formData.fitness_level || null,
        medical_notes: formData.medical_notes.trim(),
      };

      if (formData.new_password) {
        payload.old_password = formData.old_password;
        payload.new_password = formData.new_password;
      }

      const res = await authService.updateProfile(payload);
      setSuccessMsg("Cập nhật trang cá nhân thành công!");

      if (res?.user) {
        window.dispatchEvent(new CustomEvent("user_profile_updated", { detail: res.user }));
        if (onProfileUpdated) {
          onProfileUpdated(res.user);
        }
      }

      setTimeout(() => {
        onClose();
      }, 900);
    } catch (err) {
      let msg = "Có lỗi xảy ra khi cập nhật trang cá nhân.";
      if (typeof err === "string") {
        msg = err;
      } else if (err?.response?.data?.message) {
        msg = err.response.data.message;
      } else if (err?.response?.data?.error) {
        msg = err.response.data.error;
      } else if (err?.message) {
        msg = err.message;
      }
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  const previewAvatarSrc = resolveMediaUrl(formData.avatar_url);
  const initials = (formData.name || currentUser?.name || "U")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .slice(-2)
    .join("")
    .toUpperCase() || "U";

  const viewMotionClass =
    viewDirection === "forward"
      ? "motion-slide-in-right"
      : viewDirection === "back"
        ? "motion-slide-in-left"
        : "";
  const tabMotionClass =
    tabDirection === "forward"
      ? "motion-slide-in-right"
      : tabDirection === "back"
        ? "motion-slide-in-left"
        : "";

  return (
    <div
      className="sr-user-scope fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs motion-backdrop-enter font-be-vietnam"
      onClick={handleCloseModal}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-edit-dialog-title"
        className="bg-white rounded-2xl w-full max-w-2xl max-h-[92vh] flex flex-col shadow-2xl border border-[#E5EAE5] overflow-hidden motion-modal-enter font-be-vietnam"
        onClick={(e) => e.stopPropagation()}
      >
        {modalView === "avatar_picker" && (
          <div key="view-avatar-picker" className={`flex flex-col flex-1 min-h-0 ${viewMotionClass}`}>
            <AvatarPickerView
              currentAvatarUrl={formData.avatar_url}
              presets={PRESET_AVATARS}
              onSelectPreset={handleSelectPreset}
              onPickLocalFile={handlePickLocalFile}
              onSubmitImageUrl={handleSubmitImageUrl}
              onRemoveAvatar={handleRemoveAvatar}
              onBack={() => navigateView("profile", "back")}
              onClose={handleCloseModal}
            />
          </div>
        )}

        {modalView === "avatar_crop" && (
          <div key="view-avatar-crop" className={`flex flex-col flex-1 min-h-0 ${viewMotionClass}`}>
            <AvatarCropView
              imageSrc={cropDraft.src}
              isExternalUrl={cropDraft.isExternalUrl}
              onBack={() => navigateView("avatar_picker", "back")}
              onCancel={() => navigateView("avatar_picker", "back")}
              onClose={handleCloseModal}
              onConfirm={handleConfirmCrop}
            />
          </div>
        )}

        {modalView === "profile" && (
          <div key="view-profile" className={`flex flex-col flex-1 min-h-0 ${viewMotionClass}`}>
            {/* Header */}
            <div className="relative flex items-center justify-center px-6 py-4 border-b border-[#E5EAE5] bg-white">
              <h2
                id="profile-edit-dialog-title"
                className="text-[20px] font-bold text-[#26352E] m-0 text-center"
              >
                Chỉnh sửa trang cá nhân
              </h2>
              <button
                type="button"
                aria-label="Đóng hộp thoại chỉnh sửa trang cá nhân"
                onClick={handleCloseModal}
                disabled={loading}
                className="absolute right-4 w-9 h-9 rounded-full bg-[#F2F5F1] hover:bg-[#E7ECE8] flex items-center justify-center text-[#516159] hover:text-[#26352E] border-0 cursor-pointer transition-colors disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Navigation Tabs */}
            <div className="flex border-b border-[#E5EAE5] bg-white px-6 gap-2 overflow-x-auto">
              <button
                type="button"
                onClick={() => handleSelectTab("basic")}
                className={`flex items-center gap-2 py-3 px-4 text-sm font-semibold border-b-2 transition-colors cursor-pointer bg-transparent border-t-0 border-x-0 whitespace-nowrap ${
                  activeTab === "basic"
                    ? "border-[#2F5D4A] text-[#2F5D4A]"
                    : "border-transparent text-[#516159] hover:text-[#26352E]"
                }`}
              >
                <User className="w-4 h-4" />
                <span>Thông tin cá nhân</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectTab("safety")}
                className={`flex items-center gap-2 py-3 px-4 text-sm font-semibold border-b-2 transition-colors cursor-pointer bg-transparent border-t-0 border-x-0 whitespace-nowrap ${
                  activeTab === "safety"
                    ? "border-[#2F5D4A] text-[#2F5D4A]"
                    : "border-transparent text-[#516159] hover:text-[#26352E]"
                }`}
              >
                <ShieldAlert className="w-4 h-4" />
                <span>Thông tin an toàn</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectTab("security")}
                className={`flex items-center gap-2 py-3 px-4 text-sm font-semibold border-b-2 transition-colors cursor-pointer bg-transparent border-t-0 border-x-0 whitespace-nowrap ${
                  activeTab === "security"
                    ? "border-[#2F5D4A] text-[#2F5D4A]"
                    : "border-transparent text-[#516159] hover:text-[#26352E]"
                }`}
              >
                <Lock className="w-4 h-4" />
                <span>Đổi mật khẩu</span>
              </button>
            </div>

            {/* Form Body + Footer */}
            <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col">
              <div className="flex-1 overflow-y-auto px-6 py-6 flex flex-col gap-6">
                {errorMsg && (
                  <div className="flex items-center gap-2 bg-[#FFF8F7] text-[#BA1A1A] p-3 rounded-lg text-sm border border-[#BA1A1A]/30">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {successMsg && (
                  <div className="flex items-center gap-2 bg-[#EBF3EF] text-[#2F5D4A] p-3 rounded-lg text-sm border border-[#2F5D4A]/30">
                    <CheckCircle className="w-4 h-4 shrink-0" />
                    <span>{successMsg}</span>
                  </div>
                )}

                {/* TAB 1: THÔNG TIN CÁ NHÂN */}
                {activeTab === "basic" && (
                  <div key="tab-basic" className={`flex flex-col gap-6 ${tabMotionClass}`}>
                    {/* Facebook-style Avatar Section */}
                    <section className="flex flex-col gap-4 pb-6 border-b border-[#E5EAE5]">
                      <div className="flex items-center justify-between">
                        <h3 className="text-base font-semibold text-[#26352E] m-0">
                          Ảnh đại diện
                        </h3>
                        <button
                          type="button"
                          onClick={() => navigateView("avatar_picker", "forward")}
                          className="text-sm font-semibold text-[#2F5D4A] hover:text-[#254B3C] hover:underline bg-transparent border-0 p-1 cursor-pointer transition-colors"
                        >
                          Chỉnh sửa
                        </button>
                      </div>

                      <div className="flex justify-center">
                        <button
                          type="button"
                          onClick={() => navigateView("avatar_picker", "forward")}
                          aria-label="Chỉnh sửa ảnh đại diện"
                          className="motion-press w-28 h-28 sm:w-32 sm:h-32 rounded-full overflow-hidden bg-[#EBF3EF] border border-[#DCEBE3] flex items-center justify-center p-0 cursor-pointer hover:opacity-95 focus:outline-none focus:ring-2 focus:ring-[#2F5D4A] focus:ring-offset-2 transition-opacity"
                        >
                          {previewAvatarSrc ? (
                            <img
                              src={previewAvatarSrc}
                              alt="Ảnh đại diện hiện tại"
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                e.currentTarget.style.display = "none";
                              }}
                            />
                          ) : (
                            <span className="text-3xl font-bold text-[#2F5D4A] select-none">
                              {initials}
                            </span>
                          )}
                        </button>
                      </div>
                    </section>

                    {/* Personal Info Fields */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor="profile-name-input"
                          className="text-[13px] font-medium text-[#26352E]"
                        >
                          Họ và tên <span className="text-[#BA1A1A]">*</span>
                        </label>
                        <input
                          id="profile-name-input"
                          type="text"
                          name="name"
                          required
                          value={formData.name}
                          onChange={handleChange}
                          placeholder="Nhập họ và tên"
                          className="px-3 py-2.5 text-sm rounded-lg border border-[#C5CCC7] bg-white text-[#26352E] outline-none focus:border-[#2F5D4A]"
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor="profile-phone-input"
                          className="text-[13px] font-medium text-[#26352E]"
                        >
                          Số điện thoại
                        </label>
                        <input
                          id="profile-phone-input"
                          type="tel"
                          name="phone"
                          value={formData.phone}
                          onChange={handleChange}
                          placeholder="Nhập số điện thoại"
                          className="px-3 py-2.5 text-sm rounded-lg border border-[#C5CCC7] bg-white text-[#26352E] outline-none focus:border-[#2F5D4A]"
                        />
                      </div>
                    </div>

                    {/* Email (Readonly) */}
                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="profile-email-input"
                        className="text-[13px] font-medium text-[#26352E]"
                      >
                        Email
                      </label>
                      <div className="relative flex items-center">
                        <input
                          id="profile-email-input"
                          type="email"
                          disabled
                          value={currentUser?.email || "Chưa thiết lập email"}
                          className="w-full pl-3 pr-10 py-2.5 text-sm rounded-lg border border-[#E5EAE5] bg-[#F2F5F1] text-[#516159] cursor-not-allowed"
                        />
                        <Lock
                          aria-hidden="true"
                          className="w-4 h-4 text-[#516159] absolute right-3 pointer-events-none"
                        />
                      </div>
                      <p className="text-[13px] text-[#516159] m-0">
                        Email không thể thay đổi.
                      </p>
                    </div>
                  </div>
                )}

                {/* TAB 2: THÔNG TIN AN TOÀN */}
                {activeTab === "safety" && (
                  <div key="tab-safety" className={`flex flex-col gap-4 ${tabMotionClass}`}>
                    <section className="flex flex-col gap-4 p-4 rounded-xl border border-[#E5EAE5] bg-[#F8FAF7]">
                      <div>
                        <h3 className="text-base font-semibold text-[#26352E] m-0">
                          Thông tin sức khỏe
                        </h3>
                        <p className="text-sm text-[#516159] mt-1 mb-0">
                          Tự khai báo để hỗ trợ chuẩn bị hoạt động trekking phù hợp.
                        </p>
                      </div>

                      <label className="flex flex-col gap-1.5 text-[13px] font-medium text-[#26352E]">
                        Ngày sinh
                        <input
                          type="date"
                          name="date_of_birth"
                          max={new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
                            .toISOString()
                            .slice(0, 10)}
                          value={formData.date_of_birth}
                          onChange={handleChange}
                          className="px-3 py-2.5 text-sm font-normal rounded-lg border border-[#C5CCC7] bg-white text-[#26352E] outline-none focus:border-[#2F5D4A]"
                        />
                      </label>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <label className="flex flex-col gap-1.5 text-[13px] font-medium text-[#26352E]">
                          Chiều cao (cm)
                          <input
                            type="number"
                            name="height_cm"
                            min="1"
                            max="300"
                            step="0.1"
                            value={formData.height_cm}
                            onChange={handleChange}
                            placeholder="Ví dụ: 170"
                            className="px-3 py-2.5 text-sm font-normal rounded-lg border border-[#C5CCC7] bg-white text-[#26352E] outline-none focus:border-[#2F5D4A]"
                          />
                        </label>
                        <label className="flex flex-col gap-1.5 text-[13px] font-medium text-[#26352E]">
                          Cân nặng (kg)
                          <input
                            type="number"
                            name="weight_kg"
                            min="1"
                            max="500"
                            step="0.1"
                            value={formData.weight_kg}
                            onChange={handleChange}
                            placeholder="Ví dụ: 65"
                            className="px-3 py-2.5 text-sm font-normal rounded-lg border border-[#C5CCC7] bg-white text-[#26352E] outline-none focus:border-[#2F5D4A]"
                          />
                        </label>
                      </div>

                      <label className="flex flex-col gap-1.5 text-[13px] font-medium text-[#26352E]">
                        Tình trạng thể lực
                        <select
                          name="fitness_level"
                          value={formData.fitness_level}
                          onChange={handleChange}
                          className="px-3 py-2.5 text-sm font-normal rounded-lg border border-[#C5CCC7] bg-white text-[#26352E] outline-none focus:border-[#2F5D4A]"
                        >
                          <option value="">Chưa cung cấp</option>
                          <option value="fit">Khỏe</option>
                          <option value="normal">Bình thường</option>
                          <option value="low_fitness">Thể lực yếu</option>
                        </select>
                      </label>
                    </section>

                    <div className="bg-[#EBF3EF]/60 p-4 rounded-xl border border-[#DCEBE3] flex items-start gap-2.5">
                      <HeartHandshake className="w-5 h-5 text-[#2F5D4A] shrink-0 mt-0.5" />
                      <p className="text-sm text-[#26352E] m-0 leading-relaxed">
                        <strong>Thông tin cứu hộ Sơn Trà:</strong> Đội ngũ kiểm lâm và cứu hộ sẽ sử dụng thông tin này trong trường hợp bạn gặp sự cố khi trekking.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="flex flex-col gap-1.5">
                        <label className="text-[13px] font-medium text-[#26352E]">
                          Người thân liên hệ khẩn cấp
                        </label>
                        <input
                          type="text"
                          name="emergency_contact_name"
                          value={formData.emergency_contact_name}
                          onChange={handleChange}
                          placeholder="Ví dụ: Nguyễn Văn B"
                          className="px-3 py-2.5 text-sm rounded-lg border border-[#C5CCC7] bg-white text-[#26352E] outline-none focus:border-[#2F5D4A]"
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label className="text-[13px] font-medium text-[#26352E]">
                          Số điện thoại khẩn cấp
                        </label>
                        <input
                          type="tel"
                          name="emergency_contact_phone"
                          value={formData.emergency_contact_phone}
                          onChange={handleChange}
                          placeholder="Nhập số điện thoại"
                          className="px-3 py-2.5 text-sm rounded-lg border border-[#C5CCC7] bg-white text-[#26352E] outline-none focus:border-[#2F5D4A]"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-[13px] font-medium text-[#26352E]">
                        Lưu ý y tế / dị ứng / bệnh nền
                      </label>
                      <textarea
                        name="medical_notes"
                        rows={3}
                        value={formData.medical_notes}
                        onChange={handleChange}
                        placeholder="Ví dụ: Dị ứng ong rừng, hen suyễn khi vận động mạnh..."
                        className="px-3 py-2.5 text-sm rounded-lg border border-[#C5CCC7] bg-white text-[#26352E] outline-none focus:border-[#2F5D4A] resize-none"
                      />
                    </div>
                  </div>
                )}

                {/* TAB 3: ĐỔI MẬT KHẨU */}
                {activeTab === "security" && (
                  <div key="tab-security" className={`flex flex-col gap-4 ${tabMotionClass}`}>
                    <div className="bg-[#FAF6EE] p-4 rounded-xl border border-[#8B6B3E]/30 flex items-start gap-2.5">
                      <Lock className="w-5 h-5 text-[#9A6B26] shrink-0 mt-0.5" />
                      <p className="text-sm text-[#26352E] m-0 leading-relaxed">
                        Chỉ nhập mật khẩu hiện tại khi bạn muốn đổi sang mật khẩu mới. Bỏ trống nếu giữ nguyên mật khẩu hiện tại.
                      </p>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-[13px] font-medium text-[#26352E]">
                        Mật khẩu hiện tại
                      </label>
                      <input
                        type="password"
                        name="old_password"
                        value={formData.old_password}
                        onChange={handleChange}
                        placeholder="Nhập mật khẩu đang dùng"
                        className="px-3 py-2.5 text-sm rounded-lg border border-[#C5CCC7] bg-white text-[#26352E] outline-none focus:border-[#2F5D4A]"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="flex flex-col gap-1.5">
                        <label className="text-[13px] font-medium text-[#26352E]">
                          Mật khẩu mới
                        </label>
                        <input
                          type="password"
                          name="new_password"
                          value={formData.new_password}
                          onChange={handleChange}
                          placeholder="Ít nhất 8 ký tự"
                          className="px-3 py-2.5 text-sm rounded-lg border border-[#C5CCC7] bg-white text-[#26352E] outline-none focus:border-[#2F5D4A]"
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label className="text-[13px] font-medium text-[#26352E]">
                          Xác nhận mật khẩu mới
                        </label>
                        <input
                          type="password"
                          name="confirm_password"
                          value={formData.confirm_password}
                          onChange={handleChange}
                          placeholder="Nhập lại mật khẩu mới"
                          className="px-3 py-2.5 text-sm rounded-lg border border-[#C5CCC7] bg-white text-[#26352E] outline-none focus:border-[#2F5D4A]"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-[#E5EAE5] bg-white">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  disabled={loading}
                  className="px-4 py-2.5 rounded-lg border-0 bg-[#F2F5F1] hover:bg-[#E7ECE8] text-sm font-semibold text-[#26352E] transition-colors cursor-pointer disabled:opacity-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-6 py-2.5 rounded-lg border-0 bg-[#2F5D4A] hover:bg-[#254B3C] text-white text-sm font-semibold transition-colors cursor-pointer flex items-center gap-2 disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Đang lưu...</span>
                    </>
                  ) : (
                    <span>Lưu thay đổi</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
