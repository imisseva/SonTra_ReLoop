import React, { useEffect, useState } from "react";
import { keepPreviousData } from "@tanstack/react-query";
import {
  BadgeCheck,
  Building,
  Check,
  Eye,
  EyeOff,
  Lock,
  RefreshCw,
  Save,
  Search,
  Shield,
  Sparkles,
  Unlock,
  UserPlus,
  Users,
} from "lucide-react";
import { api } from "../../../lib/axios";
import { useAppQuery } from "../../../lib/queryClient";
import { QUERY_TIERS, qk } from "../../../lib/queryKeys";
import { SaasSelect } from "../../../components/ui/SaasPrimitives";
import { AdminPageHeader, AdminPageShell } from "../components/AdminPageShell";
import VendorAvatar from "../../vendor/components/VendorAvatar";
import { STAFF_PERMISSION_CATALOG, STAFF_PRESETS } from "../../../lib/staffPermissions";

const DEPARTMENT_OPTIONS = [
  { value: "Đội kiểm lâm Sơn Trà", label: "Đội kiểm lâm Sơn Trà" },
  { value: "Tổ truyền thông & Vận hành", label: "Tổ truyền thông & Vận hành" },
  { value: "Tổ tuần tra Bãi Nam", label: "Tổ tuần tra Bãi Nam" },
  { value: "Trạm Checkpoint Chùa Linh Ứng", label: "Trạm checkpoint Chùa Linh Ứng" },
  { value: "Tổ Cứu Hộ Đỉnh Bàn Cờ", label: "Tổ cứu hộ đỉnh Bàn Cờ" },
  { value: "Ban Giám Đốc BQL", label: "Ban giám đốc BQL" },
];

const UsersListView = ({
  users,
  totalFiltered,
  page,
  totalPages,
  hasPrevious,
  hasNext,
  onPageChange,
  searchQuery,
  onSearchChange,
  loading,
  isFetching,
  onRefresh,
  onToggleStatus,
}) => {
  return (
    <section className="sr-table-card">
      <div className="p-4 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--sr-border)]">
        <div className="flex flex-col gap-0.5">
          <h2 className="sr-h2 m-0">Danh sách tài khoản ({totalFiltered})</h2>
          <span className="text-xs text-[var(--sr-text-muted)]">
            Dữ liệu đồng bộ trực tiếp từ cơ sở dữ liệu hệ thống (tìm kiếm toàn bộ tài khoản)
          </span>
        </div>

        <div className="sr-toolbar-group">
          <button
            type="button"
            onClick={onRefresh}
            className="sr-btn sr-btn-sm sr-btn-secondary"
            title="Tải lại danh sách"
          >
            <RefreshCw size={14} className={loading || isFetching ? "animate-spin" : ""} aria-hidden="true" />
            <span>Tải lại</span>
          </button>

          <div className="sr-toolbar-search">
            <Search size={14} aria-hidden="true" />
            <input
              type="text"
              aria-label="Tìm theo tên, email, SĐT"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Tìm theo tên, email, SĐT..."
            />
          </div>
        </div>
      </div>

      {loading ? (
        <p role="status" className="p-8 text-center text-sm text-[var(--sr-text-muted)]">
          Đang tải danh sách tài khoản...
        </p>
      ) : users.length === 0 ? (
        <p className="p-8 text-center text-sm text-[var(--sr-text-muted)]">
          Không tìm thấy tài khoản nào phù hợp với bộ lọc hiện tại.
        </p>
      ) : (
        <>
          <div className="sr-table-scroll">
            <table className="sr-table">
              <caption className="sr-only">Danh sách tài khoản người dùng hệ thống</caption>
              <thead>
                <tr>
                  <th scope="col">Họ và tên</th>
                  <th scope="col">Email</th>
                  <th scope="col">Số điện thoại</th>
                  <th scope="col">Vai trò</th>
                  <th scope="col">Điểm RE-Points</th>
                  <th scope="col">Ngày đăng ký</th>
                  <th scope="col">Trạng thái</th>
                  <th scope="col">Hành động</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => {
                  const isLocked =
                    user.status === "banned" ||
                    user.status === "locked" ||
                    user.status === "inactive";
                  return (
                    <tr key={user.id}>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <VendorAvatar
                            logoUrl={user.avatar_url}
                            brandName={user.name || "U"}
                            fallbackText={user.name ? user.name.charAt(0).toUpperCase() : "U"}
                            alt=""
                          />
                          <span className="font-semibold">{user.name || "Người dùng ReLoop"}</span>
                        </div>
                      </td>
                      <td className="text-xs text-[var(--sr-text-secondary)]">
                        {user.email || "Chưa có"}
                      </td>
                      <td className="text-xs text-[var(--sr-text-secondary)]">
                        {user.phone || "Chưa cung cấp"}
                      </td>
                      <td>
                        <span className="sr-badge sr-badge-neutral">{user.role_label}</span>
                      </td>
                      <td className="font-semibold text-[var(--sr-accent-ink)] sr-tabular">
                        {user.total_eco_points?.toLocaleString("vi-VN") || 0} pts
                      </td>
                      <td className="text-xs text-[var(--sr-text-muted)]">{user.created_at}</td>
                      <td>
                        <span className={`sr-badge ${!isLocked ? "sr-badge-moss" : "sr-badge-urgent"}`}>
                          <span className="sr-badge-dot" aria-hidden="true" />
                          <span>{!isLocked ? "Đang hoạt động" : "Đã khóa"}</span>
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => onToggleStatus(user.id, user.name || user.email, isLocked)}
                          className={`sr-btn sr-btn-sm ${
                            !isLocked ? "sr-btn-destructive" : "sr-btn-secondary"
                          }`}
                        >
                          {!isLocked ? (
                            <>
                              <Lock size={13} aria-hidden="true" />
                              <span>Khóa</span>
                            </>
                          ) : (
                            <>
                              <Unlock size={13} aria-hidden="true" />
                              <span>Mở khóa</span>
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div className="p-4 flex items-center justify-between gap-3 border-t border-[var(--sr-border)] text-xs text-[var(--sr-text-secondary)]">
              <span>
                Trang {page} / {totalPages} · Hiển thị {users.length} / {totalFiltered} tài khoản
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!hasPrevious || isFetching}
                  onClick={() => onPageChange(Math.max(1, page - 1))}
                  className="sr-btn sr-btn-sm sr-btn-secondary"
                >
                  Trang trước
                </button>
                <button
                  type="button"
                  disabled={!hasNext || isFetching}
                  onClick={() => onPageChange(Math.min(totalPages, page + 1))}
                  className="sr-btn sr-btn-sm sr-btn-secondary"
                >
                  Trang sau
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
};

const StaffAccountFormSection = ({
  formData,
  setFormData,
  handleChange,
  permissions,
  togglePermission,
  applyPreset,
  showPassword,
  setShowPassword,
  generateNewPassword,
  handleSubmit,
  handleCancel,
  loading,
}) => {
  return (
    <section className="sr-card">
      <div className="flex items-center gap-3 pb-4 border-b border-[var(--sr-border)]">
        <span className="sr-avatar" aria-hidden="true">
          <BadgeCheck size={18} />
        </span>
        <div className="flex flex-col gap-0.5">
          <h2 className="sr-h2 m-0">Tạo mới tài khoản nhân viên BQL thực địa (Staff)</h2>
          <p className="text-xs text-[var(--sr-text-muted)] m-0">
            Cấp quyền kiểm soát trạm cân rác checkpoint, tiếp nhận sự cố hiện trường và dẫn đoàn
            trekking.
          </p>
        </div>
      </div>

      <div className="sr-grid-2">
        <div className="sr-field">
          <label htmlFor="staff-code" className="sr-field-label">
            Mã nhân viên BQL *
          </label>
          <input
            id="staff-code"
            type="text"
            name="employeeCode"
            value={formData.employeeCode}
            onChange={handleChange}
            placeholder="VD: BQL-2026-009"
            className="sr-input"
          />
        </div>

        <div className="sr-field">
          <label htmlFor="staff-name" className="sr-field-label">
            Họ và tên nhân viên *
          </label>
          <input
            id="staff-name"
            type="text"
            name="fullName"
            value={formData.fullName}
            onChange={handleChange}
            placeholder="Ví dụ: Nguyễn Văn Hoàng"
            className="sr-input"
          />
        </div>

        <div className="sr-field">
          <label htmlFor="staff-email" className="sr-field-label">
            Email công vụ đăng nhập *
          </label>
          <input
            id="staff-email"
            type="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            placeholder="hoangnv.bql@sontra.gov.vn"
            className="sr-input"
          />
        </div>

        <div className="sr-field">
          <label htmlFor="staff-phone" className="sr-field-label">
            Số điện thoại công vụ
          </label>
          <input
            id="staff-phone"
            type="text"
            name="phone"
            value={formData.phone}
            onChange={handleChange}
            placeholder="0912 345 678"
            className="sr-input"
          />
        </div>

        <div className="sr-field">
          <span className="sr-field-label">Phòng ban / trạm trực</span>
          <SaasSelect
            value={formData.department}
            options={DEPARTMENT_OPTIONS}
            onChange={(val) => setFormData((prev) => ({ ...prev, department: val }))}
            className="w-full"
          />
        </div>

        <div className="sr-field">
          <label htmlFor="staff-pos" className="sr-field-label">
            Chức vụ
          </label>
          <input
            id="staff-pos"
            type="text"
            name="position"
            value={formData.position}
            onChange={handleChange}
            placeholder="Kiểm lâm viên / nhân viên trạm cân rác"
            className="sr-input"
          />
        </div>
      </div>

      <div className="p-4 rounded-lg border border-[var(--sr-border)] bg-[var(--sr-bg-page)] flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="staff-pass" className="sr-field-label">
            Mật khẩu khởi tạo ban đầu
          </label>
          <button
            type="button"
            onClick={generateNewPassword}
            className="sr-btn sr-btn-sm sr-btn-ghost text-[var(--sr-accent-ink)]"
          >
            <Sparkles size={13} aria-hidden="true" />
            <span>Tạo ngẫu nhiên mật khẩu mạnh</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <input
            id="staff-pass"
            type={showPassword ? "text" : "password"}
            value={formData.tempPassword}
            onChange={(e) =>
              handleChange({ target: { name: "tempPassword", value: e.target.value } })
            }
            className="sr-input font-mono"
          />
          <button
            type="button"
            aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
            onClick={() => setShowPassword(!showPassword)}
            className="sr-btn sr-btn-sm sr-btn-secondary shrink-0"
          >
            {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold m-0">Danh mục phân quyền tác nghiệp:</h3>
          <div className="flex flex-wrap gap-2">
            {Object.values(STAFF_PRESETS).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset)}
                className="sr-btn sr-btn-sm sr-btn-secondary"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
        <div className="sr-grid-2">
          {permissions.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={p.selected}
              onClick={() => togglePermission(p.id)}
              className={`sr-card-item flex-row items-center gap-2.5 text-left cursor-pointer ${
                p.selected ? "is-selected bg-[var(--sr-accent-soft)]" : ""
              }`}
            >
              <span
                className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                  p.selected
                    ? "bg-[var(--sr-accent)] border-[var(--sr-accent)] text-[var(--sr-on-accent)]"
                    : "border-[var(--sr-border-strong)]"
                }`}
              >
                {p.selected && <Check size={12} aria-hidden="true" />}
              </span>
              <span className="text-xs font-medium">{p.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-4 border-t border-[var(--sr-border)]">
        <button type="button" onClick={handleCancel} className="sr-btn sr-btn-sm sr-btn-secondary">
          Hủy bỏ
        </button>
        <button
          type="button"
          disabled={loading}
          onClick={handleSubmit}
          className="sr-btn sr-btn-sm sr-btn-primary"
        >
          {loading ? (
            <RefreshCw size={14} className="animate-spin" aria-hidden="true" />
          ) : (
            <Save size={14} aria-hidden="true" />
          )}
          <span>{loading ? "Đang tạo..." : "Lưu và cấp tài khoản"}</span>
        </button>
      </div>
    </section>
  );
};

export default function UserManagementPage() {
  const [activeTab, setActiveTab] = useState("customer");
  const [page, setPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [isSubmittingStaff, setIsSubmittingStaff] = useState(false);
  const [counts, setCounts] = useState({
    customers: 0,
    vendors: 0,
    staffs: 0,
  });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const clean = searchQuery.trim();
      setDebouncedSearch(clean);
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const handleTabChange = (nextTab) => {
    setActiveTab(nextTab);
    setPage(1);
  };

  const queryParams =
    page === 1 && !debouncedSearch
      ? { role: activeTab }
      : {
          role: activeTab,
          page,
          ...(debouncedSearch ? { search: debouncedSearch } : {}),
        };
  const queryKey =
    page === 1 && !debouncedSearch
      ? qk.adminUsers(activeTab)
      : qk.adminUsers(activeTab, { page, search: debouncedSearch });

  const usersQuery = useAppQuery({
    queryKey,
    enabled: activeTab !== "create",
    queryFn: async ({ signal }) => {
      const res = await api.get("/accounts/users/", { params: queryParams, signal });
      if (res.data && Array.isArray(res.data.results)) {
        return res.data;
      }
      throw new Error("Không tải được danh sách tài khoản.");
    },
    ...QUERY_TIERS.PORTAL,
    placeholderData: keepPreviousData,
  });

  useEffect(() => {
    const data = usersQuery.data;
    if (data && !usersQuery.isPlaceholderData) {
      setCounts({
        customers: data.total_customers ?? 0,
        vendors: data.total_vendors ?? 0,
        staffs: data.total_staffs ?? 0,
      });
    }
  }, [usersQuery.data, usersQuery.isPlaceholderData]);

  const isUsersError =
    activeTab !== "create" && usersQuery.isError && usersQuery.data === undefined;
  const users = isUsersError ? [] : usersQuery.data?.results ?? [];
  const totalFiltered = usersQuery.data?.total_filtered ?? users.length;
  const totalPages = usersQuery.data?.total_pages ?? 1;
  const currentPage = usersQuery.data?.page ?? page;
  const hasPrevious = Boolean(usersQuery.data?.has_previous);
  const hasNext = Boolean(usersQuery.data?.has_next);
  const loading =
    activeTab !== "create" && usersQuery.isPending && usersQuery.data === undefined;
  const fetchUsers = () => {
    if (activeTab !== "create") {
      void usersQuery.refetch();
    }
  };

  const [formData, setFormData] = useState({
    employeeCode: "BQL-2026-005",
    fullName: "",
    email: "",
    phone: "",
    department: STAFF_PRESETS.station.department,
    position: STAFF_PRESETS.station.position,
    tempPassword: "SonTra@ReLoop2026",
  });

  const [permissions, setPermissions] = useState(() =>
    STAFF_PERMISSION_CATALOG.map((item) => ({
      ...item,
      selected: STAFF_PRESETS.station.permissions.includes(item.id),
    }))
  );

  const applyPreset = (preset) => {
    setFormData((prev) => ({
      ...prev,
      department: preset.department,
      position: preset.position,
    }));
    setPermissions(
      STAFF_PERMISSION_CATALOG.map((item) => ({
        ...item,
        selected: preset.permissions.includes(item.id),
      }))
    );
  };

  const [showPassword, setShowPassword] = useState(false);

  const handleToggleStatus = async (userId, userName, isCurrentlyLocked) => {
    const actionText = isCurrentlyLocked ? "Mở khóa" : "Tạm khóa";
    if (!window.confirm(`Bạn có chắc chắn muốn ${actionText} tài khoản của "${userName}"?`)) {
      return;
    }

    try {
      const res = await api.post(`/accounts/users/${userId}/toggle-status/`);
      const data = res.data;
      if (data?.success) {
        alert(`${data.message}`);
        fetchUsers();
      } else {
        alert(`Lỗi: ${data?.error || "Không thể đổi trạng thái"}`);
      }
    } catch (err) {
      const rawError = err.response?.data?.error;
      const errMsg =
        (typeof rawError === "string" ? rawError : rawError?.detail) ||
        err.response?.data?.message;
      alert(errMsg ? `Lỗi: ${errMsg}` : "Không thể kết nối tới Backend!");
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const togglePermission = (id) => {
    setPermissions((prev) =>
      prev.map((p) => (p.id === id ? { ...p, selected: !p.selected } : p))
    );
  };

  const generateNewPassword = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%";
    let pass = "ST@";
    for (let i = 0; i < 7; i++) {
      pass += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setFormData((prev) => ({ ...prev, tempPassword: pass }));
  };

  const handleCancel = () => {
    setFormData({
      employeeCode: "BQL-2026-005",
      fullName: "",
      email: "",
      phone: "",
      department: "Đội kiểm lâm Sơn Trà",
      position: "Kiểm lâm viên tuần tra",
      tempPassword: "SonTra@ReLoop2026",
    });
  };

  const handleSubmitStaff = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!formData.fullName || !formData.email || !formData.employeeCode) {
      alert("Vui lòng điền đầy đủ mã nhân viên, họ tên và email công vụ!");
      return;
    }

    const selectedPermissions = permissions.filter((p) => p.selected).map((p) => p.id);
    if (selectedPermissions.length === 0) {
      alert("Vui lòng chọn ít nhất 1 quyền tác nghiệp cho tài khoản staff!");
      return;
    }

    setIsSubmittingStaff(true);
    const payload = {
      employee_code: formData.employeeCode,
      name: formData.fullName,
      email: formData.email,
      phone: formData.phone,
      department: formData.department,
      position: formData.position,
      password: formData.tempPassword,
      permissions: selectedPermissions,
    };

    try {
      const response = await api.post("/accounts/staffs/", payload);
      const resData = response.data;
      if (resData?.status === "success") {
        alert(
          `Đã cấp tài khoản nhân viên BQL thành công!\n\n` +
            `Mã nhân viên: ${resData.data.employee_code}\n` +
            `Họ tên: ${resData.data.name}\n` +
            `Email đăng nhập: ${resData.data.email}\n` +
            `Mật khẩu: ${formData.tempPassword}`
        );
        handleCancel();
        setActiveTab("staff");
      } else {
        const errorMsg = resData?.errors
          ? Object.entries(resData.errors)
              .map(([k, v]) => `${k}: ${v}`)
              .join("\n")
          : resData?.message || "Không thể tạo tài khoản";
        alert(`Lỗi tạo tài khoản:\n\n${errorMsg}`);
      }
    } catch (err) {
      const resData = err.response?.data;
      if (resData) {
        const errorMsg = resData.errors
          ? Object.entries(resData.errors)
              .map(([k, v]) => `${k}: ${v}`)
              .join("\n")
          : resData.message || resData.error || "Không thể tạo tài khoản";
        alert(`Lỗi tạo tài khoản:\n\n${errorMsg}`);
      } else {
        alert("Không thể kết nối tới API backend!");
      }
    } finally {
      setIsSubmittingStaff(false);
    }
  };

  return (
    <AdminPageShell>
      <AdminPageHeader
        title="Quản trị tài khoản & phân quyền"
        subtitle="Kiểm soát phân quyền cán bộ BQL, đơn vị lữ hành và tài khoản du khách trên toàn nền tảng"
        actions={
          <div className="sr-segment-group" role="group" aria-label="Nhóm tài khoản">
            <button
              type="button"
              aria-pressed={activeTab === "customer"}
              onClick={() => handleTabChange("customer")}
              className={`sr-segment-btn inline-flex items-center gap-1.5 ${
                activeTab === "customer" ? "is-selected" : ""
              }`}
            >
              <Users size={13} aria-hidden="true" />
              <span>Du khách ({counts.customers})</span>
            </button>
            <button
              type="button"
              aria-pressed={activeTab === "vendor"}
              onClick={() => handleTabChange("vendor")}
              className={`sr-segment-btn inline-flex items-center gap-1.5 ${
                activeTab === "vendor" ? "is-selected" : ""
              }`}
            >
              <Building size={13} aria-hidden="true" />
              <span>Vendor ({counts.vendors})</span>
            </button>
            <button
              type="button"
              aria-pressed={activeTab === "staff"}
              onClick={() => handleTabChange("staff")}
              className={`sr-segment-btn inline-flex items-center gap-1.5 ${
                activeTab === "staff" ? "is-selected" : ""
              }`}
            >
              <Shield size={13} aria-hidden="true" />
              <span>Cán bộ BQL ({counts.staffs})</span>
            </button>
            <button
              type="button"
              aria-pressed={activeTab === "create"}
              onClick={() => handleTabChange("create")}
              className={`sr-segment-btn inline-flex items-center gap-1.5 ${
                activeTab === "create" ? "is-selected" : ""
              }`}
            >
              <UserPlus size={13} aria-hidden="true" />
              <span>Cấp tài khoản staff</span>
            </button>
          </div>
        }
      />

      {activeTab === "create" ? (
        <StaffAccountFormSection
          formData={formData}
          setFormData={setFormData}
          handleChange={handleChange}
          permissions={permissions}
          togglePermission={togglePermission}
          applyPreset={applyPreset}
          showPassword={showPassword}
          setShowPassword={setShowPassword}
          generateNewPassword={generateNewPassword}
          handleSubmit={handleSubmitStaff}
          handleCancel={handleCancel}
          loading={isSubmittingStaff}
        />
      ) : (
        <>
          {isUsersError && (
            <div role="alert" className="sr-callout sr-callout-urgent justify-between">
              <span>Không tải được danh sách tài khoản. Vui lòng thử lại.</span>
              <button
                type="button"
                onClick={fetchUsers}
                className="sr-btn sr-btn-sm sr-btn-secondary"
              >
                Thử lại
              </button>
            </div>
          )}
          <UsersListView
            users={users}
            totalFiltered={totalFiltered}
            page={currentPage}
            totalPages={totalPages}
            hasPrevious={hasPrevious}
            hasNext={hasNext}
            onPageChange={setPage}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            loading={loading}
            isFetching={usersQuery.isFetching}
            onRefresh={fetchUsers}
            onToggleStatus={handleToggleStatus}
          />
        </>
      )}
    </AdminPageShell>
  );
}
