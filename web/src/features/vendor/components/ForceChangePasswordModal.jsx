import React, { useState } from "react";
import { AlertCircle, CheckCircle2, Eye, EyeOff, KeyRound, Lock, LogOut } from "lucide-react";
import { api } from "../../../lib/axios";
import { extractErrorMessage } from "../../../utils/apiError";

export default function ForceChangePasswordModal({ email, onSuccess, onLogout }) {
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!oldPassword || !newPassword || !confirmPassword) {
      setError("Vui lòng nhập đầy đủ mật khẩu tạm và mật khẩu mới.");
      return;
    }
    if (newPassword.length < 6) {
      setError("Mật khẩu mới phải có ít nhất 6 ký tự.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Xác nhận mật khẩu mới chưa khớp.");
      return;
    }
    if (newPassword === oldPassword) {
      setError("Mật khẩu mới phải khác mật khẩu tạm thời.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.patch("/accounts/me/", {
        old_password: oldPassword,
        new_password: newPassword,
      });
      const updatedUser = res.data?.user;
      if (updatedUser) {
        try {
          const existing = JSON.parse(localStorage.getItem("user_info") || "null") || {};
          localStorage.setItem(
            "user_info",
            JSON.stringify({ ...existing, ...updatedUser, must_change_password: false })
          );
        } catch {
          localStorage.setItem("user_info", JSON.stringify({ ...updatedUser, must_change_password: false }));
        }
      }
      onSuccess?.(updatedUser);
    } catch (err) {
      setError(extractErrorMessage(err, "Không thể đổi mật khẩu. Vui lòng kiểm tra lại mật khẩu tạm thời."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="force-pwd-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs"
    >
      <div className="w-full max-w-md bg-white rounded-3xl border border-[var(--sr-border)] shadow-2xl overflow-hidden">
        <div className="px-6 py-5 bg-[var(--sr-bg-page)] border-b border-[var(--sr-border)] flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[var(--sr-accent-soft)] text-[var(--sr-accent-ink)] flex items-center justify-center shrink-0">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-[var(--sr-warn-soft)] text-[var(--sr-warn)]">
              Bảo mật lần đầu đăng nhập
            </span>
            <h2 id="force-pwd-title" className="text-lg font-bold font-fraunces text-[var(--sr-text-primary)] mt-1">
              Đổi mật khẩu mới để tiếp tục
            </h2>
            <p className="text-xs text-[var(--sr-text-secondary)] mt-0.5 m-0">
              Tài khoản <strong>{email || "đối tác"}</strong> đang dùng mật khẩu tạm gửi qua email.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-[var(--sr-urgent-soft)] border border-[var(--sr-urgent)] flex items-start gap-2 text-xs text-[var(--sr-urgent-ink)]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="temp-password" className="block text-xs font-bold text-[var(--sr-text-primary)]">
              Mật khẩu tạm thời (trong Gmail)
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[var(--sr-text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="temp-password"
                type={showPasswords ? "text" : "password"}
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                placeholder="Nhập mật khẩu tạm từ email"
                autoComplete="current-password"
                className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-[var(--sr-border)] bg-[var(--sr-bg-page)] text-sm focus:outline-none focus:border-[var(--sr-accent)] focus:bg-white"
              />
              <button
                type="button"
                onClick={() => setShowPasswords((v) => !v)}
                aria-label={showPasswords ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--sr-text-muted)] hover:text-[var(--sr-text-primary)] cursor-pointer"
              >
                {showPasswords ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="new-password" className="block text-xs font-bold text-[var(--sr-text-primary)]">
              Mật khẩu mới (tối thiểu 6 ký tự)
            </label>
            <input
              id="new-password"
              type={showPasswords ? "text" : "password"}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Nhập mật khẩu mới của bạn"
              autoComplete="new-password"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--sr-border)] bg-[var(--sr-bg-page)] text-sm focus:outline-none focus:border-[var(--sr-accent)] focus:bg-white"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="confirm-password" className="block text-xs font-bold text-[var(--sr-text-primary)]">
              Xác nhận mật khẩu mới
            </label>
            <input
              id="confirm-password"
              type={showPasswords ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Nhập lại mật khẩu mới"
              autoComplete="new-password"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--sr-border)] bg-[var(--sr-bg-page)] text-sm focus:outline-none focus:border-[var(--sr-accent)] focus:bg-white"
            />
          </div>

          <div className="pt-2 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onLogout}
              className="px-3.5 py-2.5 rounded-xl border border-[var(--sr-border)] text-xs font-bold text-[var(--sr-text-secondary)] hover:bg-[var(--sr-bg-page)] flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Đăng xuất</span>
            </button>

            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-[var(--sr-accent)] hover:bg-[var(--sr-accent-hover)] disabled:opacity-50 !text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <CheckCircle2 className="w-4 h-4 text-white" />
              <span>{submitting ? "Đang cập nhật..." : "Lưu mật khẩu & Vào cổng"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
