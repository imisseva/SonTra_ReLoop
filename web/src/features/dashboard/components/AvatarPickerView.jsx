import React, { useRef, useState } from "react";
import { AlertCircle, ArrowLeft, Check, Link2, Plus, Trash2, X } from "lucide-react";

export default function AvatarPickerView({
  currentAvatarUrl,
  presets,
  onSelectPreset,
  onPickLocalFile,
  onSubmitImageUrl,
  onRemoveAvatar,
  onBack,
  onClose,
}) {
  const fileInputRef = useRef(null);
  const [showUrlForm, setShowUrlForm] = useState(false);
  const [urlInput, setUrlInput] = useState("");
  const [localError, setLocalError] = useState("");
  const [confirmingRemove, setConfirmingRemove] = useState(false);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setLocalError("Vui lòng chọn tệp ảnh hợp lệ (JPG, PNG, WebP).");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setLocalError("Kích thước ảnh không được vượt quá 10 MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result;
      if (typeof result === "string" && result) {
        setLocalError("");
        onPickLocalFile(result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUrlContinue = (e) => {
    e.preventDefault();
    const trimmed = urlInput.trim();
    if (!/^https?:\/\/.+/i.test(trimmed)) {
      setLocalError("Vui lòng nhập liên kết ảnh hợp lệ bắt đầu bằng http:// hoặc https://.");
      return;
    }
    setLocalError("");
    onSubmitImageUrl(trimmed);
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 font-be-vietnam">
      {/* Header */}
      <div className="relative flex items-center justify-between px-6 py-4 border-b border-[#E5EAE5] bg-white">
        <button
          type="button"
          onClick={onBack}
          aria-label="Quay lại chỉnh sửa trang cá nhân"
          className="w-9 h-9 rounded-full bg-[#F2F5F1] hover:bg-[#E7ECE8] flex items-center justify-center text-[#26352E] border-0 cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        <h2
          id="profile-edit-dialog-title"
          className="text-[20px] font-bold text-[#26352E] m-0 text-center"
        >
          Cập nhật ảnh đại diện
        </h2>

        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng hộp thoại"
          className="w-9 h-9 rounded-full bg-[#F2F5F1] hover:bg-[#E7ECE8] flex items-center justify-center text-[#516159] hover:text-[#26352E] border-0 cursor-pointer transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-6 py-6 flex flex-col gap-6 bg-white">
        {localError && (
          <div className="flex items-center gap-2 bg-[#FFF8F7] text-[#BA1A1A] p-3 rounded-lg text-sm border border-[#BA1A1A]/30">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{localError}</span>
          </div>
        )}

        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png, image/jpeg, image/jpg, image/webp"
          onChange={handleFileChange}
          className="hidden"
        />

        {/* 2 Primary Upload Methods */}
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="motion-press flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border-0 bg-[#EBF3EF] hover:bg-[#DCEBE3] text-[#2F5D4A] text-sm font-semibold cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Tải ảnh lên</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowUrlForm((prev) => !prev);
                setLocalError("");
              }}
              aria-expanded={showUrlForm}
              className="motion-press flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border-0 bg-[#F2F5F1] hover:bg-[#E7ECE8] text-[#26352E] text-sm font-semibold cursor-pointer transition-colors"
            >
              <Link2 className="w-4 h-4 text-[#516159]" />
              <span>Sử dụng liên kết ảnh</span>
            </button>
          </div>

          {showUrlForm && (
            <form onSubmit={handleUrlContinue} className="motion-fade-in flex flex-col sm:flex-row gap-2 pt-2">
              <input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="Dán liên kết ảnh (https://...)"
                className="flex-1 px-3 py-2.5 text-sm rounded-lg border border-[#C5CCC7] bg-white text-[#26352E] outline-none focus:border-[#2F5D4A]"
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-lg border-0 bg-[#2F5D4A] hover:bg-[#254B3C] text-white text-sm font-semibold cursor-pointer shrink-0 transition-colors"
              >
                Tiếp tục
              </button>
            </form>
          )}
        </div>

        {/* Suggested Mascot Avatars */}
        <section className="flex flex-col gap-4">
          <div>
            <h3 className="text-base font-semibold text-[#26352E] m-0">
              Ảnh đại diện gợi ý
            </h3>
            <p className="text-sm text-[#516159] mt-1 mb-0">
              Khám phá bộ sưu tập linh vật Sơn Trà.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {presets.map((avatar) => {
              const isSelected = currentAvatarUrl === avatar.url;
              return (
                <button
                  key={avatar.id}
                  type="button"
                  onClick={() => onSelectPreset(avatar.url)}
                  className={`motion-press flex flex-col items-center gap-2 p-3 rounded-xl border transition-colors cursor-pointer bg-white ${
                    isSelected
                      ? "border-[#2F5D4A] bg-[#EBF3EF]/40"
                      : "border-[#E5EAE5] hover:border-[#2F5D4A]/60 hover:bg-[#F7F8F5]"
                  }`}
                >
                  <div className="relative w-16 h-16">
                    <img
                      src={avatar.url}
                      alt={avatar.name}
                      className={`w-16 h-16 rounded-full object-cover ${
                        isSelected ? "ring-2 ring-[#2F5D4A] ring-offset-2" : ""
                      }`}
                    />
                    {isSelected && (
                      <span
                        aria-hidden="true"
                        className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-[#2F5D4A] text-white flex items-center justify-center ring-2 ring-white"
                      >
                        <Check className="w-3 h-3 stroke-[2.5]" />
                      </span>
                    )}
                  </div>
                  <span className="text-[13px] font-medium text-[#26352E] text-center leading-snug">
                    {avatar.name}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Remove Avatar Action */}
        {Boolean(currentAvatarUrl) && (
          <div className="pt-4 border-t border-[#E5EAE5] flex flex-col gap-2">
            {!confirmingRemove ? (
              <button
                type="button"
                onClick={() => setConfirmingRemove(true)}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg border-0 bg-[#FFF8F7] hover:bg-[#FFDAD6]/60 text-[#BA1A1A] text-sm font-semibold cursor-pointer transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                <span>Xóa ảnh đại diện</span>
              </button>
            ) : (
              <div className="motion-fade-in flex flex-col sm:flex-row items-center justify-between gap-2 p-3 rounded-xl bg-[#FFF8F7] border border-[#BA1A1A]/30">
                <span className="text-sm text-[#BA1A1A] font-medium text-center sm:text-left">
                  Xóa ảnh đại diện và dùng chữ cái mặc định?
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmingRemove(false)}
                    className="px-3 py-1.5 rounded-lg border-0 bg-white hover:bg-[#F2F5F1] text-[13px] font-semibold text-[#516159] cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmingRemove(false);
                      onRemoveAvatar();
                    }}
                    className="px-3 py-1.5 rounded-lg border-0 bg-[#BA1A1A] hover:bg-[#93000A] text-white text-[13px] font-semibold cursor-pointer"
                  >
                    Xác nhận xóa
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
