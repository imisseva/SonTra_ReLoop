import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Camera, Check, CheckCircle2, ClipboardList, Leaf, MapPin, Trash2 } from "lucide-react";
import { useUserEco } from "../../../context/UserEcoContext";
import { PageHeader } from "../../../components/ui/SaasPrimitives";
import { UserEmptyState, UserLoadingSkeleton, UserToast } from "../../../components/ui/UserPrimitives";

const TASK_ICONS = [Trash2, MapPin, ClipboardList];

export default function MissionsFigmaPage() {
  const navigate = useNavigate();
  const { tasks: rawTasks = [], completedTasksCount = 0, totalTasksCount = 0, completeTask, isLoadingEco } = useUserEco();
  const tasks = Array.isArray(rawTasks) ? rawTasks : [];
  const [toast, setToast] = useState({ message: "", tone: "success" });
  const [selectedTask, setSelectedTask] = useState(null);
  const [proofName, setProofName] = useState("");
  const [note, setNote] = useState("");
  const [proofFile, setProofFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const displayTasks = useMemo(
    () => tasks.map((task, index) => ({ ...task, icon: TASK_ICONS[index % TASK_ICONS.length] })),
    [tasks]
  );
  const progress =
    totalTasksCount > 0 ? Math.min(100, Math.round((completedTasksCount / totalTasksCount) * 100)) : 0;

  const showToast = (message, tone = "success") => {
    setToast({ message, tone });
    window.setTimeout(() => setToast({ message: "", tone: "success" }), 3800);
  };

  const claim = async (task, evidence = {}) => {
    if (task.status === "completed") return null;
    const result = await completeTask(task.id, evidence);
    if (result?.error) {
      showToast(result.error, "error");
    } else {
      showToast(result?.message || `Đã ghi nhận nhiệm vụ “${task.title}”.`, "success");
    }
    return result;
  };

  const resetSelection = () => {
    setSelectedTask(null);
    setProofFile(null);
    setProofName("");
    setNote("");
  };

  const submitEvidence = async () => {
    if (!proofFile) {
      showToast("Vui lòng chọn ảnh minh chứng trước khi gửi xác thực.", "warning");
      return;
    }
    setSubmitting(true);
    const evidence = {
      proof_file: proofFile,
      proof_name: proofFile.name,
      proof_type: proofFile.type,
      note: note.trim(),
      ...(selectedTask.order_vendor_id ? { order_vendor_id: selectedTask.order_vendor_id } : {}),
    };
    try {
      if (navigator.geolocation) {
        const needsStrictGps = selectedTask.mission_type === "checkin_gps";
        const location = await new Promise((resolve) =>
          navigator.geolocation.getCurrentPosition(resolve, () => resolve(null), {
            enableHighAccuracy: needsStrictGps,
            timeout: needsStrictGps ? 6000 : 1500,
            maximumAge: needsStrictGps ? 0 : 60000,
          })
        );
        if (location) {
          evidence.latitude = location.coords.latitude;
          evidence.longitude = location.coords.longitude;
          evidence.gps_accuracy_m = location.coords.accuracy;
          evidence.captured_at = new Date(location.timestamp).toISOString();
        }
      }
      const result = await claim(selectedTask, evidence);
      if (result?.success) {
        resetSelection();
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (selectedTask) {
    return (
      <div className="sr-page">
        <UserToast
          message={toast.message}
          tone={toast.tone}
          onClose={() => setToast({ message: "", tone: "success" })}
        />

        <PageHeader
          title={selectedTask.title}
          subtitle={`Hoàn tất các bước bên dưới để nhận +${selectedTask.points} RE-Points`}
          actions={
            <button type="button" className="sr-btn sr-btn-secondary sr-btn-sm" onClick={resetSelection}>
              <ArrowLeft size={14} aria-hidden="true" />
              <span>Quay lại danh sách</span>
            </button>
          }
        />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="sr-surface p-6 flex flex-col gap-4">
            <h2 className="m-0 text-base font-semibold text-[var(--sr-text-primary)]">Ảnh minh chứng</h2>
            <label className="flex flex-col items-center justify-center text-center gap-3 p-8 rounded-2xl border-2 border-dashed border-[var(--sr-border-strong)] bg-[var(--sr-bg-page)] hover:border-[var(--sr-accent)] cursor-pointer transition-colors">
              <span className="w-12 h-12 rounded-full bg-[var(--sr-accent-soft)] text-[var(--sr-accent)] inline-flex items-center justify-center">
                <Camera size={22} aria-hidden="true" />
              </span>
              <span className="text-sm text-[var(--sr-text-secondary)]">
                {proofName || "Chụp hoặc tải ảnh rác đã gom tại Checkpoint GPS"}
              </span>
              <span className="sr-btn sr-btn-secondary sr-btn-sm">Chọn ảnh</span>
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0] || null;
                  setProofFile(file);
                  setProofName(file?.name || "");
                }}
              />
            </label>
          </section>

          <section className="sr-surface p-6 flex flex-col gap-4">
            <div className="flex items-center gap-2 rounded-xl px-3.5 py-2.5 bg-[var(--sr-accent-soft)] border border-[var(--sr-accent-border)] text-xs font-medium text-[var(--sr-accent-ink)]">
              <CheckCircle2 size={16} aria-hidden="true" className="shrink-0" />
              <span>Vị trí GPS sẽ được xác nhận tự động khi bạn gửi minh chứng</span>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-[var(--sr-text-primary)]">Ghi chú trải nghiệm</span>
              <textarea
                rows={4}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Chia sẻ cảm nhận của bạn về chuyến đi hoặc tình trạng tuyến đường..."
                className="w-full rounded-xl border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] px-3.5 py-2.5 text-sm text-[var(--sr-text-primary)] outline-none focus:border-[var(--sr-accent)]"
              />
            </label>

            <button
              type="button"
              disabled={submitting}
              onClick={submitEvidence}
              className="sr-btn sr-btn-primary w-full justify-center"
            >
              {submitting ? "Đang xác thực..." : selectedTask.mission_type === "checkin_gps" ? "Gửi check-in" : "Gửi minh chứng"}
            </button>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="sr-page">
      <UserToast
        message={toast.message}
        tone={toast.tone}
        onClose={() => setToast({ message: "", tone: "success" })}
      />

      <PageHeader
        title="Nhiệm vụ Xanh"
        subtitle="Hoàn thành hoạt động bảo vệ thiên nhiên Sơn Trà để tích lũy thêm RE-Points"
      />

      {/* Weekly Progress Hero Banner */}
      <section className="rounded-2xl bg-gradient-to-r from-forest-900 via-forest-700 to-forest-600 p-6 sm:p-7 text-white shadow-md ring-1 ring-forest-900/10 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="flex items-start gap-4">
          <span className="w-12 h-12 rounded-2xl bg-white/15 text-white ring-1 ring-white/20 inline-flex items-center justify-center shrink-0">
            <Leaf size={22} aria-hidden="true" />
          </span>
          <div>
            <h2 className="m-0 text-lg font-bold text-white tracking-tight">
              Hành động nhỏ — Tác động lớn
            </h2>
            <p className="m-0 mt-1 text-sm text-forest-50/90 leading-relaxed max-w-xl">
              Gửi minh chứng tại checkpoint sau mỗi chuyến đi để mở khóa điểm thưởng và huy hiệu mới.
            </p>
          </div>
        </div>

        <div className="w-full md:w-72 flex flex-col gap-2 shrink-0 rounded-xl bg-white/10 p-4 ring-1 ring-white/15 backdrop-blur-xs">
          <div className="flex items-center justify-between text-xs font-medium text-forest-100 sr-tabular">
            <span>Nhiệm vụ tuần này</span>
            <strong className="text-white font-semibold">
              {completedTasksCount}/{totalTasksCount} ({progress}%)
            </strong>
          </div>
          <div className="h-2.5 rounded-full bg-white/20 overflow-hidden">
            <div
              className="h-full rounded-full bg-terra-500 transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </section>

      {/* Mission Grid */}
      <section aria-label="Danh sách nhiệm vụ xanh" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {isLoadingEco ? (
          <UserLoadingSkeleton count={3} variant="card" />
        ) : displayTasks.length === 0 ? (
          <UserEmptyState
            icon={Leaf}
            title="Hiện chưa có nhiệm vụ xanh đang mở"
            description="Các thử thách tuần mới sẽ sớm được cập nhật. Trong lúc chờ, bạn có thể khám phá các tuyến trekking sinh thái Sơn Trà."
            action={
              <button
                type="button"
                className="sr-btn sr-btn-primary sr-btn-sm"
                onClick={() => navigate("/dashboard/trekking")}
              >
                Khám phá tour
              </button>
            }
          />
        ) : (
          displayTasks.map((task) => {
            const Icon = task.icon;
            const done = task.status === "completed";
            const pending = task.status === "pending_review";
            return (
              <article key={task.id} className="sr-surface p-5 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="w-10 h-10 rounded-xl bg-[var(--sr-accent-soft)] text-[var(--sr-accent)] inline-flex items-center justify-center shrink-0">
                    <Icon size={18} aria-hidden="true" />
                  </span>
                  <span className="sr-terra-pill px-2.5 py-1 rounded-full text-xs font-semibold sr-tabular">
                    +{task.points} RE-Points
                  </span>
                </div>

                <h3 className="m-0 text-base font-semibold text-[var(--sr-text-primary)] leading-snug">
                  {task.title}
                </h3>

                <div className="mt-auto pt-2">
                  <button
                    type="button"
                    onClick={() => setSelectedTask(task)}
                    disabled={done || pending}
                    className={`sr-btn w-full justify-center ${
                      done ? "sr-btn-secondary" : pending ? "sr-btn-secondary" : "sr-btn-primary"
                    }`}
                  >
                    {done ? (
                      <>
                        <Check size={15} aria-hidden="true" />
                        <span>Đã hoàn thành</span>
                      </>
                    ) : pending ? (
                      <span>Đang chờ duyệt</span>
                    ) : (
                      <span>Nhận nhiệm vụ</span>
                    )}
                  </button>
                </div>
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
