import React, { useState, useEffect, useRef } from "react";
import { 
  X, 
  User, 
  Phone, 
  Mail, 
  Lock, 
  ShieldAlert, 
  HeartHandshake, 
  CheckCircle, 
  AlertCircle,
  Camera,
  Sparkles,
  Upload,
  Link as LinkIcon
} from "lucide-react";
import authService from "../../auth/api/authService";

// Bộ sưu tập 6 avatar linh vật Sơn Trà
const PRESET_AVATARS = [
  {
    id: "vooc",
    name: "Voọc chà vá",
    role: "Nữ hoàng linh trưởng",
    url: "https://images.unsplash.com/photo-1540573133985-87b6da6d54a9?auto=format&fit=crop&w=200&q=80"
  },
  {
    id: "eagle",
    name: "Đại bàng biển",
    role: "Chúa tể bầu trời",
    url: "https://images.unsplash.com/photo-1611689342806-0863700ce1e4?auto=format&fit=crop&w=200&q=80"
  },
  {
    id: "banyan",
    name: "Cây đa ngàn năm",
    role: "Linh hồn Sơn Trà",
    url: "https://images.unsplash.com/photo-1513836279014-a89f7a76ae86?auto=format&fit=crop&w=200&q=80"
  },
  {
    id: "turtle",
    name: "Rùa biển Bãi Bắc",
    role: "Sứ giả đại dương",
    url: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=200&q=80"
  },
  {
    id: "coral",
    name: "San hô Hòn Sụp",
    role: "Rạn ngọc sinh thái",
    url: "https://images.unsplash.com/photo-1546026423-cc4642628d2b?auto=format&fit=crop&w=200&q=80"
  },
  {
    id: "ranger",
    name: "Kiểm lâm Sơn Trà",
    role: "Người gác rừng",
    url: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80"
  }
];

export default function ProfileEditModal({ isOpen, onClose, currentUser, onProfileUpdated }) {
  const [activeTab, setActiveTab] = useState("basic"); // 'basic' | 'safety' | 'security'
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const fileInputRef = useRef(null);
  const [isLocalFile, setIsLocalFile] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);

  const handleImageFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setErrorMsg("Vui lòng chọn một tệp hình ảnh hợp lệ (PNG, JPG, WEBP, v.v.)");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg("Kích thước tệp quá lớn. Vui lòng chọn ảnh nhỏ hơn 10MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        // Tự động tối ưu hóa kích thước avatar (320x320) bằng HTML5 Canvas
        // Đảm bảo ảnh sắc nét, tải cực nhanh (<40KB) và lưu trực tiếp an toàn vào CSDL
        const canvas = document.createElement("canvas");
        const maxSize = 320;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxSize) {
            height = Math.round((height * maxSize) / width);
            width = maxSize;
          }
        } else {
          if (height > maxSize) {
            width = Math.round((width * maxSize) / height);
            height = maxSize;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);

        const optimizedDataUrl = canvas.toDataURL("image/jpeg", 0.88);
        setFormData((prev) => ({ ...prev, avatar_url: optimizedDataUrl }));
        setIsLocalFile(true);
        setErrorMsg("");
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    avatar_url: "",
    emergency_contact_name: "",
    emergency_contact_phone: "",
    date_of_birth: "",
    height_cm: "",
    weight_kg: "",
    fitness_level: "",
    medical_notes: "",
    old_password: "",
    new_password: "",
    confirm_password: ""
  });

  useEffect(() => {
    if (isOpen && currentUser) {
      setFormData({
        name: currentUser.name || "",
        phone: currentUser.phone || "",
        avatar_url: currentUser.avatar_url || "",
        emergency_contact_name: currentUser.emergency_contact_name || currentUser.raw_user_meta_data?.emergency_contact_name || "",
        emergency_contact_phone: currentUser.emergency_contact_phone || currentUser.raw_user_meta_data?.emergency_contact_phone || "",
        date_of_birth: currentUser.date_of_birth || "",
        height_cm: currentUser.height_cm ?? "",
        weight_kg: currentUser.weight_kg ?? "",
        fitness_level: currentUser.fitness_level || "",
        medical_notes: currentUser.medical_notes || currentUser.raw_user_meta_data?.medical_notes || "",
        old_password: "",
        new_password: "",
        confirm_password: ""
      });
      setErrorMsg("");
      setSuccessMsg("");
    }
  }, [isOpen, currentUser]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSelectAvatar = (url) => {
    setFormData((prev) => ({ ...prev, avatar_url: url }));
    setIsLocalFile(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    // Validate password if user entered one
    if (formData.new_password) {
      if (formData.new_password.length < 8) {
        setErrorMsg("Mật khẩu mới phải có ít nhất 8 ký tự.");
        return;
      }
      if (formData.new_password !== formData.confirm_password) {
        setErrorMsg("Mật khẩu xác nhận không khớp với mật khẩu mới.");
        return;
      }
      if (!formData.old_password) {
        setErrorMsg("Vui lòng nhập mật khẩu hiện tại để xác nhận đổi mật khẩu.");
        return;
      }
    }

    // Phone format basic check
    if (formData.phone && !/^\+?[0-9]{9,15}$/.test(formData.phone.replace(/[\s\-\.]/g, ""))) {
      setErrorMsg("Số điện thoại không hợp lệ (từ 9 đến 15 chữ số).");
      return;
    }

    setLoading(true);

    try {
      const payload = {
        name: formData.name.trim(),
        phone: formData.phone.trim() || null,
        avatar_url: (formData.avatar_url || "").trim(),
        emergency_contact_name: formData.emergency_contact_name.trim(),
        emergency_contact_phone: formData.emergency_contact_phone.trim(),
        date_of_birth: formData.date_of_birth || null,
        height_cm: formData.height_cm === "" ? null : Number(formData.height_cm),
        weight_kg: formData.weight_kg === "" ? null : Number(formData.weight_kg),
        fitness_level: formData.fitness_level || null,
        medical_notes: formData.medical_notes.trim()
      };

      if (formData.new_password) {
        payload.old_password = formData.old_password;
        payload.new_password = formData.new_password;
      }

      const res = await authService.updateProfile(payload);
      setSuccessMsg("Cập nhật hồ sơ thành công!");
      
      if (res?.user) {
        window.dispatchEvent(new CustomEvent("user_profile_updated", { detail: res.user }));
        if (onProfileUpdated) {
          onProfileUpdated(res.user);
        }
      }

      setTimeout(() => {
        onClose();
      }, 1200);
    } catch (err) {
      console.error("Profile update error:", err);
      let msg = "Có lỗi xảy ra khi cập nhật hồ sơ.";
      if (typeof err === "string") {
        msg = err;
      } else if (err?.old_password) {
        msg = Array.isArray(err.old_password) ? err.old_password[0] : err.old_password;
      } else if (err?.phone) {
        msg = Array.isArray(err.phone) ? err.phone[0] : err.phone;
      } else if (err?.message) {
        msg = err.message;
      }
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="sr-user-scope fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs motion-backdrop-enter">
      <div 
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-edit-dialog-title"
        className="bg-white rounded-2xl w-full max-w-2xl max-h-[92vh] flex flex-col shadow-2xl border border-[#E5EAE5] overflow-hidden motion-modal-enter"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4.5 border-b border-[#E5EAE5] bg-[#F7F8F5]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#EBF3EF] text-[#356B55] flex items-center justify-center font-bold">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 id="profile-edit-dialog-title" className="text-[#26352E] text-lg font-bold font-fraunces m-0">
                Chỉnh sửa hồ sơ cá nhân
              </h2>
              <p className="text-xs text-[#516159] m-0">
                Cập nhật thông tin nhận diện, an toàn dã ngoại và bảo mật
              </p>
            </div>
          </div>
          <button 
            type="button"
            aria-label="Đóng hộp thoại chỉnh sửa hồ sơ"
            onClick={onClose}
            className="p-1.5 rounded-xl text-[#516159] hover:bg-[#EBF3EF] hover:text-[#26352E] border-0 bg-transparent cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-[#E5EAE5] bg-white px-6 gap-2 pt-2">
          <button
            type="button"
            onClick={() => setActiveTab("basic")}
            className={`flex items-center gap-2 py-3 px-4 font-bold text-xs border-b-2 transition-all cursor-pointer bg-transparent border-t-0 border-x-0 ${
              activeTab === "basic" 
                ? "border-[#356B55] text-[#356B55]"
                : "border-transparent text-[#516159] hover:text-[#26352E]"
            }`}
          >
            <User className="w-4 h-4" />
            <span>Thông tin cơ bản</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("safety")}
            className={`flex items-center gap-2 py-3 px-4 font-bold text-xs border-b-2 transition-all cursor-pointer bg-transparent border-t-0 border-x-0 ${
              activeTab === "safety" 
                ? "border-[#356B55] text-[#356B55]"
                : "border-transparent text-[#516159] hover:text-[#26352E]"
            }`}
          >
            <ShieldAlert className="w-4 h-4" />
            <span>An toàn & y tế</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("security")}
            className={`flex items-center gap-2 py-3 px-4 font-bold text-xs border-b-2 transition-all cursor-pointer bg-transparent border-t-0 border-x-0 ${
              activeTab === "security" 
                ? "border-[#356B55] text-[#356B55]"
                : "border-transparent text-[#516159] hover:text-[#26352E]"
            }`}
          >
            <Lock className="w-4 h-4" />
            <span>Đổi mật khẩu</span>
          </button>
        </div>

        {/* Notifications */}
        <div className="px-6 pt-3">
          {errorMsg && (
            <div className="flex items-center gap-2.5 bg-red-50 text-red-700 p-3 rounded-2xl text-xs border border-red-200 animate-fade-in">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-center gap-2.5 bg-[#EBF3EF] text-[#356B55] p-3 rounded-2xl text-xs border border-[#356B55]/30 animate-fade-in">
              <CheckCircle className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}
        </div>

        {/* Modal Body Form */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 flex flex-col gap-5">
          {/* TAB 1: BASIC INFO */}
          {activeTab === "basic" && (
            <div className="flex flex-col gap-5">
              {/* Avatar Selector Section */}
              <div className="flex flex-col gap-3 bg-[#F7F8F5] p-4 rounded-2xl border border-[#E5EAE5]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#26352E] flex items-center gap-1.5 font-fraunces">
                    <Sparkles className="w-4 h-4 text-[#356B55]" />
                    Ảnh đại diện hoặc avatar linh vật Sơn Trà
                  </span>
                  {formData.avatar_url && (
                    <button
                      type="button"
                      onClick={() => setFormData((p) => ({ ...p, avatar_url: "" }))}
                      className="text-xs text-[#B4433A] hover:underline bg-transparent border-0 cursor-pointer"
                    >
                      Dùng chữ cái mặc định
                    </button>
                  )}
                </div>

                {/* Live Preview & Presets */}
                <div className="flex flex-col sm:flex-row items-center gap-4">
                  <div 
                    onClick={() => fileInputRef.current?.click()}
                    title="Bấm để chọn ảnh từ máy hoặc điện thoại"
                    className="w-18 h-18 rounded-2xl overflow-hidden bg-white border-2 border-[#356B55] flex items-center justify-center shrink-0 shadow-xs relative group cursor-pointer"
                  >
                    {formData.avatar_url ? (
                      <img 
                        src={formData.avatar_url} 
                        alt="Ảnh đại diện xem trước"
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          e.target.onerror = null;
                          e.target.src = "https://images.unsplash.com/photo-1540573133985-87b6da6d54a9?auto=format&fit=crop&w=200&q=80";
                        }}
                      />
                    ) : (
                      <span className="font-fraunces text-xl font-bold text-[#356B55]">
                        {(formData.name || "U").substring(0, 2).toUpperCase()}
                      </span>
                    )}
                  </div>

                  <div className="flex-1 grid grid-cols-3 sm:grid-cols-6 gap-2 w-full">
                    {PRESET_AVATARS.map((avatar) => {
                      const isSelected = formData.avatar_url === avatar.url;
                      return (
                        <button
                          key={avatar.id}
                          type="button"
                          onClick={() => handleSelectAvatar(avatar.url)}
                          title={`${avatar.name} (${avatar.role})`}
                          className={`flex flex-col items-center gap-1 p-1 rounded-xl border transition-all cursor-pointer bg-white ${
                            isSelected 
                              ? "border-[#356B55] ring-2 ring-[#356B55]/30"
                              : "border-[#E5EAE5] hover:border-[#356B55]"
                          }`}
                        >
                          <img 
                            src={avatar.url} 
                            alt={avatar.name} 
                            className="w-10 h-10 rounded-lg object-cover" 
                          />
                          <span className="text-xs font-medium text-[#26352E] truncate max-w-full">
                            {avatar.name.split(" ")[0]}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Hidden File Input for Device/Phone */}
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/png, image/jpeg, image/jpg, image/webp"
                  onChange={handleImageFileChange}
                  className="hidden"
                />

                {/* Upload Buttons & Options */}
                <div className="flex flex-col gap-2 pt-1">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex-1 flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-xl border border-dashed border-[#356B55] bg-white hover:bg-[#EBF3EF]/60 text-[#26352E] text-xs font-bold transition-all cursor-pointer shadow-2xs group"
                    >
                      <div className="w-6 h-6 rounded-lg bg-[#EBF3EF] text-[#356B55] flex items-center justify-center group-hover:scale-110 transition-transform">
                        <Upload className="w-3.5 h-3.5" />
                      </div>
                      <span className="">Chọn ảnh từ máy tính hoặc điện thoại</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowUrlInput(!showUrlInput)}
                      className="px-3 py-2.5 text-xs font-medium text-[#516159] hover:text-[#26352E] bg-white hover:bg-[#F7F8F5] border border-[#E5EAE5] rounded-xl transition-all cursor-pointer shrink-0 flex items-center gap-1"
                      title="Chuyển sang dán link ảnh từ web"
                    >
                      <LinkIcon className="w-3.5 h-3.5" />
                      <span>{showUrlInput ? "Ẩn URL" : "Dán URL"}</span>
                    </button>
                  </div>

                  {isLocalFile && (
                    <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                      <span className="flex items-center gap-1.5 font-bold">
                        <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                        Đã chọn ảnh từ thiết bị (bấm "Lưu thay đổi" để cập nhật)
                      </span>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="text-emerald-700 hover:underline font-bold bg-transparent border-0 cursor-pointer"
                      >
                        Đổi ảnh khác
                      </button>
                    </div>
                  )}

                  {showUrlInput && (
                    <div className="flex items-center gap-2 animate-fade-in">
                      <Camera className="w-4 h-4 text-[#516159] shrink-0" />
                      <input
                        type="url"
                        name="avatar_url"
                        value={formData.avatar_url}
                        onChange={handleChange}
                        placeholder="Dán liên kết ảnh đại diện (https://...)"
                        className="w-full text-xs p-2.5 rounded-xl border border-[#E5EAE5] bg-white text-[#26352E] outline-none focus:border-[#356B55]"
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Name & Phone */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-[#26352E] flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-[#356B55]" />
                    Họ và tên <span className="text-[#B4433A]">*</span>
                  </label>
                  <input
                    type="text"
                    name="name"
                    required
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="Ví dụ: Nguyễn Văn A"
                    className="p-3 text-xs rounded-2xl border border-[#E5EAE5] bg-white text-[#26352E] outline-none focus:border-[#356B55]"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-[#26352E] flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-[#356B55]" />
                    Số điện thoại
                  </label>
                  <input
                    type="tel"
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    placeholder="Ví dụ: 0905123456"
                    className="p-3 text-xs rounded-2xl border border-[#E5EAE5] bg-white text-[#26352E] outline-none focus:border-[#356B55]"
                  />
                </div>
              </div>

              {/* Email (Readonly) */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-[#26352E] flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-[#356B55]" />
                    Địa chỉ email (định danh tài khoản)
                  </label>
                  <span className="text-xs text-[#356B55] bg-[#EBF3EF] px-2 py-0.5 rounded-full font-bold">
                    Khóa bảo mật
                  </span>
                </div>
                <input
                  type="email"
                  disabled
                  value={currentUser?.email || "Chưa thiết lập email"}
                  className="p-3 text-xs rounded-2xl border border-[#E5EAE5] bg-[#F7F8F5] text-[#516159] cursor-not-allowed"
                />
                <p className="text-xs text-[#516159] m-0">
                  Email là mã định danh không thể thay đổi để đảm bảo tính toàn vẹn của lịch trình và ví RE-Points.
                </p>
              </div>
            </div>
          )}

          {/* TAB 2: OUTDOOR SAFETY & MEDICAL */}
          {activeTab === "safety" && (
            <div className="flex flex-col gap-5">
              <section className="flex flex-col gap-3 p-4 rounded-2xl border border-[#E5EAE5] bg-[#F7F8F5]">
                <div>
                  <h3 className="text-sm font-bold text-[#26352E] m-0">Thông tin sức khỏe</h3>
                  <p className="text-xs text-[#516159] mt-1 mb-0">Tự khai báo để hỗ trợ chuẩn bị hoạt động trekking phù hợp.</p>
                </div>
                <label className="flex flex-col gap-1.5 text-xs font-bold text-[#26352E]">Ngày sinh
                  <input type="date" name="date_of_birth" max={new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)} value={formData.date_of_birth} onChange={handleChange} className="p-3 font-normal rounded-2xl border border-[#E5EAE5] bg-white outline-none focus:border-[#356B55]" />
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="flex flex-col gap-1.5 text-xs font-bold text-[#26352E]">Chiều cao (cm)
                    <input type="number" name="height_cm" min="1" max="300" step="0.1" value={formData.height_cm} onChange={handleChange} placeholder="Ví dụ: 170" className="p-3 font-normal rounded-2xl border border-[#E5EAE5] bg-white outline-none focus:border-[#356B55]" />
                  </label>
                  <label className="flex flex-col gap-1.5 text-xs font-bold text-[#26352E]">Cân nặng (kg)
                    <input type="number" name="weight_kg" min="1" max="500" step="0.1" value={formData.weight_kg} onChange={handleChange} placeholder="Ví dụ: 65" className="p-3 font-normal rounded-2xl border border-[#E5EAE5] bg-white outline-none focus:border-[#356B55]" />
                  </label>
                </div>
                <label className="flex flex-col gap-1.5 text-xs font-bold text-[#26352E]">Tình trạng thể lực
                  <select name="fitness_level" value={formData.fitness_level} onChange={handleChange} className="p-3 font-normal rounded-2xl border border-[#E5EAE5] bg-white outline-none focus:border-[#356B55]">
                    <option value="">Chưa cung cấp</option>
                    <option value="fit">Khỏe</option>
                    <option value="normal">Bình thường</option>
                    <option value="low_fitness">Thể lực yếu</option>
                  </select>
                </label>
              </section>

              <div className="bg-[#EBF3EF]/60 p-3.5 rounded-2xl border border-[#E5EAE5] flex items-start gap-2.5">
                <HeartHandshake className="w-5 h-5 text-[#356B55] shrink-0 mt-0.5" />
                <p className="text-xs text-[#26352E] m-0 leading-relaxed">
                  <strong>Thông tin cứu hộ Sơn Trà:</strong> Nhóm kiểm lâm và đội ngũ cứu hộ sẽ sử dụng thông tin này trong trường hợp bạn trekking gặp tai nạn hoặc đi lạc trong rừng sâu bán đảo.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-[#26352E]">
                    Người thân liên hệ khẩn cấp
                  </label>
                  <input
                    type="text"
                    name="emergency_contact_name"
                    value={formData.emergency_contact_name}
                    onChange={handleChange}
                    placeholder="Ví dụ: bố / mẹ / bạn đời (Nguyễn Văn B)"
                    className="p-3 text-xs rounded-2xl border border-[#E5EAE5] bg-white text-[#26352E] outline-none focus:border-[#356B55]"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-[#26352E]">
                    SĐT người thân khẩn cấp
                  </label>
                  <input
                    type="tel"
                    name="emergency_contact_phone"
                    value={formData.emergency_contact_phone}
                    onChange={handleChange}
                    placeholder="Ví dụ: 0912345678"
                    className="p-3 text-xs rounded-2xl border border-[#E5EAE5] bg-white text-[#26352E] outline-none focus:border-[#356B55]"
                  />
                </div>
              </div>

              {/* Medical notes */}
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-[#26352E]">
                  Lưu ý y tế / dị ứng / bệnh nền đặc biệt
                </label>
                <textarea
                  name="medical_notes"
                  rows={3}
                  value={formData.medical_notes}
                  onChange={handleChange}
                  placeholder="Ví dụ: Dị ứng ong rừng, hen suyễn khi vận động mạnh, sợ độ cao hoặc có tiền sử huyết áp..."
                  className="p-3 text-xs rounded-2xl border border-[#E5EAE5] bg-white text-[#26352E] outline-none focus:border-[#356B55] resize-none"
                />
              </div>
            </div>
          )}

          {/* TAB 3: PASSWORD & SECURITY */}
          {activeTab === "security" && (
            <div className="flex flex-col gap-4">
              <div className="bg-[#FAF6EE] p-3.5 rounded-2xl border border-[#8B6B3E]/30 flex items-start gap-2.5">
                <Lock className="w-5 h-5 text-[#9A6B26] shrink-0 mt-0.5" />
                <p className="text-xs text-[#26352E] m-0 leading-relaxed">
                  Để bảo vệ tài khoản, bạn chỉ cần nhập mật khẩu hiện tại khi muốn đổi sang mật khẩu mới. Bỏ trống các ô này nếu bạn không muốn đổi mật khẩu.
                </p>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-[#26352E]">
                  Mật khẩu hiện tại
                </label>
                <input
                  type="password"
                  name="old_password"
                  value={formData.old_password}
                  onChange={handleChange}
                  placeholder="Nhập mật khẩu đang dùng"
                  className="p-3 text-xs rounded-2xl border border-[#E5EAE5] bg-white text-[#26352E] outline-none focus:border-[#356B55]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-[#26352E]">
                    Mật khẩu mới
                  </label>
                  <input
                    type="password"
                    name="new_password"
                    value={formData.new_password}
                    onChange={handleChange}
                    placeholder="Ít nhất 6 ký tự"
                    className="p-3 text-xs rounded-2xl border border-[#E5EAE5] bg-white text-[#26352E] outline-none focus:border-[#356B55]"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-bold text-[#26352E]">
                    Xác nhận mật khẩu mới
                  </label>
                  <input
                    type="password"
                    name="confirm_password"
                    value={formData.confirm_password}
                    onChange={handleChange}
                    placeholder="Nhập lại mật khẩu mới"
                    className="p-3 text-xs rounded-2xl border border-[#E5EAE5] bg-white text-[#26352E] outline-none focus:border-[#356B55]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Modal Footer Buttons */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E5EAE5] mt-auto">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-5 py-2.5 rounded-2xl border border-[#E5EAE5] text-[#516159] hover:text-[#26352E] hover:bg-[#F7F8F5] text-xs font-bold transition-colors cursor-pointer bg-white"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2.5 rounded-2xl bg-[#356B55] hover:bg-[#2A5745] text-white text-xs font-bold transition-all shadow-md cursor-pointer border-0 flex items-center gap-2 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Đang lưu...</span>
                </>
              ) : (
                <span>Lưu thay đổi</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
