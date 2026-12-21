import { supabase } from "../lib/supabase";
import { resolveMediaUrl } from "./mediaUrl";

export { resolveMediaUrl };

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_LICENSE_BYTES = 5 * 1024 * 1024;
const STORAGE_BUCKET =
  (import.meta.env?.VITE_SUPABASE_STORAGE_BUCKET || "community-images").trim() ||
  "community-images";
const LICENSE_BUCKET =
  (import.meta.env?.VITE_SUPABASE_LICENSE_BUCKET || "vendor-licenses").trim() ||
  "vendor-licenses";

const MIME_TO_EXT = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "image/gif": "gif",
  "application/pdf": "pdf",
};

function resolveFileExtension(file, fallback = "jpg") {
  const fromName = file?.name?.includes(".")
    ? file.name.split(".").pop().toLowerCase().replace(/[^a-z0-9]/g, "")
    : "";
  if (fromName) return fromName;
  return MIME_TO_EXT[String(file?.type || "").toLowerCase()] || fallback;
}

async function uploadToBucket(bucket, file, folder, defaultExt = "jpg") {
  if (!supabase || !file) return null;

  const cleanFolder = String(folder || "uploads").replace(/^\/+|\/+$/g, "") || "uploads";
  const ext = resolveFileExtension(file, defaultExt);
  const path = `${cleanFolder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  try {
    const { error } = await supabase.storage.from(bucket).upload(path, file, {
      cacheControl: "3600",
      upsert: false,
      contentType: file.type || (defaultExt === "pdf" ? "application/pdf" : "image/jpeg"),
    });
    if (error) {
      console.warn(`[Storage] Upload to "${bucket}" failed:`, error.message);
      return null;
    }
    return path;
  } catch (err) {
    console.warn(`[Storage] Unexpected error uploading to "${bucket}":`, err);
    return null;
  }
}

export function validateImageFile(file) {
  if (!file) return "Chưa chọn tệp ảnh.";
  if (!String(file.type || "").startsWith("image/")) {
    return "Vui lòng chọn tệp ảnh hợp lệ (JPG, PNG, WebP).";
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return "Ảnh không được vượt quá 8 MB.";
  }
  return null;
}

export function validateLicenseFile(file) {
  if (!file) return "Vui lòng chọn tệp giấy phép kinh doanh.";
  const mime = String(file.type || "").toLowerCase();
  const isAllowed = mime.startsWith("image/") || mime === "application/pdf";
  if (!isAllowed) {
    return "Giấy phép kinh doanh chỉ hỗ trợ PDF hoặc ảnh (JPG, PNG, WebP).";
  }
  if (file.size > MAX_LICENSE_BYTES) {
    return "Tệp giấy phép kinh doanh không được vượt quá 5 MB.";
  }
  return null;
}

/**
 * Tải ảnh lên Supabase Storage (public bucket `community-images`).
 * Trả về public URL nếu thành công, hoặc null để caller fallback về backend/local.
 */
export async function uploadImageToSupabase(file, folder = "community") {
  const path = await uploadToBucket(STORAGE_BUCKET, file, folder, "jpg");
  if (!path) return null;
  const { data } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path);
  return data?.publicUrl || null;
}

/**
 * Tải tệp giấy phép kinh doanh lên private bucket (`vendor-licenses`).
 * Trả về tham chiếu `supabase://<bucket>/<path>` để lưu DB, hoặc null nếu thất bại.
 */
export async function uploadLicenseToSupabase(file, folder = "pending") {
  const path = await uploadToBucket(LICENSE_BUCKET, file, folder, "pdf");
  if (!path) return null;
  return `supabase://${LICENSE_BUCKET}/${path}`;
}
