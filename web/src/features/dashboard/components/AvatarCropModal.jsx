import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, RotateCcw, X, ZoomIn, ZoomOut } from "lucide-react";

export const CROP_VIEWPORT_SIZE = 280;
export const CROP_CIRCLE_SIZE = 220;
export const CROP_OUTPUT_SIZE = 400;

/**
 * Pure geometry helper computing clamped pan bounds and Canvas draw rectangle
 * so the circular crop area never exposes empty background edges.
 */
export function computeCropGeometry(naturalWidth, naturalHeight, zoom = 1, offsetX = 0, offsetY = 0) {
  if (!naturalWidth || !naturalHeight) {
    return {
      scale: 1,
      renderedWidth: CROP_CIRCLE_SIZE,
      renderedHeight: CROP_CIRCLE_SIZE,
      offsetX: 0,
      offsetY: 0,
      maxOffsetX: 0,
      maxOffsetY: 0,
      drawX: 0,
      drawY: 0,
      drawWidth: CROP_OUTPUT_SIZE,
      drawHeight: CROP_OUTPUT_SIZE,
    };
  }

  const safeZoom = Math.min(3, Math.max(1, Number(zoom) || 1));
  const baseScale = Math.max(CROP_CIRCLE_SIZE / naturalWidth, CROP_CIRCLE_SIZE / naturalHeight);
  const scale = baseScale * safeZoom;
  const renderedWidth = naturalWidth * scale;
  const renderedHeight = naturalHeight * scale;

  const maxOffsetX = Math.max(0, (renderedWidth - CROP_CIRCLE_SIZE) / 2);
  const maxOffsetY = Math.max(0, (renderedHeight - CROP_CIRCLE_SIZE) / 2);
  const clampedX = Math.min(maxOffsetX, Math.max(-maxOffsetX, offsetX));
  const clampedY = Math.min(maxOffsetY, Math.max(-maxOffsetY, offsetY));

  const ratio = CROP_OUTPUT_SIZE / CROP_CIRCLE_SIZE;
  const drawWidth = renderedWidth * ratio;
  const drawHeight = renderedHeight * ratio;
  const drawX = CROP_OUTPUT_SIZE / 2 + clampedX * ratio - drawWidth / 2;
  const drawY = CROP_OUTPUT_SIZE / 2 + clampedY * ratio - drawHeight / 2;

  return {
    scale,
    renderedWidth,
    renderedHeight,
    offsetX: clampedX,
    offsetY: clampedY,
    maxOffsetX,
    maxOffsetY,
    drawX,
    drawY,
    drawWidth,
    drawHeight,
  };
}

export function AvatarCropView({ imageSrc, isExternalUrl = false, onBack, onCancel, onClose, onConfirm }) {
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [corsBlocked, setCorsBlocked] = useState(false);
  const dragRef = useRef(null);
  const imgRef = useRef(null);

  useEffect(() => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setNaturalSize({ width: 0, height: 0 });
    setSaving(false);
    setLoadError("");
    setCorsBlocked(false);
  }, [imageSrc]);

  const geometry = useMemo(
    () => computeCropGeometry(naturalSize.width, naturalSize.height, zoom, offset.x, offset.y),
    [naturalSize.width, naturalSize.height, zoom, offset.x, offset.y]
  );

  const clampWithZoom = useCallback(
    (nextX, nextY, nextZoom) => {
      const g = computeCropGeometry(naturalSize.width, naturalSize.height, nextZoom, nextX, nextY);
      return { x: g.offsetX, y: g.offsetY };
    },
    [naturalSize.width, naturalSize.height]
  );

  const handleZoomChange = (nextZoom) => {
    const clampedZoom = Math.min(3, Math.max(1, Number(nextZoom.toFixed(2))));
    setZoom(clampedZoom);
    setOffset((prev) => clampWithZoom(prev.x, prev.y, clampedZoom));
  };

  const handlePointerDown = (e) => {
    if (!naturalSize.width) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: geometry.offsetX,
      originY: geometry.offsetY,
    };
  };

  const handlePointerMove = (e) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setOffset(clampWithZoom(dragRef.current.originX + dx, dragRef.current.originY + dy, zoom));
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleWheel = (e) => {
    if (!naturalSize.width) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.12 : -0.12;
    handleZoomChange(zoom + delta);
  };

  const handleImageError = () => {
    if (isExternalUrl && !corsBlocked) {
      // Retry without crossOrigin so preview still renders if host blocks CORS
      setCorsBlocked(true);
      return;
    }
    setLoadError("Không thể tải ảnh từ đường dẫn này. Vui lòng kiểm tra lại liên kết hoặc chọn ảnh từ thiết bị.");
  };

  const handleSaveCrop = () => {
    const img = imgRef.current;
    if (!img || !naturalSize.width || saving) return;

    if (corsBlocked) {
      onConfirm({ dataUrl: imageSrc, blob: null, isExternalDirect: true });
      return;
    }

    setSaving(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = CROP_OUTPUT_SIZE;
      canvas.height = CROP_OUTPUT_SIZE;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, CROP_OUTPUT_SIZE, CROP_OUTPUT_SIZE);
      ctx.drawImage(img, geometry.drawX, geometry.drawY, geometry.drawWidth, geometry.drawHeight);

      const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
      canvas.toBlob(
        (blob) => {
          setSaving(false);
          onConfirm({ dataUrl, blob: blob || null, isExternalDirect: false });
        },
        "image/jpeg",
        0.9
      );
    } catch {
      setSaving(false);
      if (isExternalUrl) {
        onConfirm({ dataUrl: imageSrc, blob: null, isExternalDirect: true });
      } else {
        setLoadError("Không thể xử lý ảnh này. Vui lòng thử lại với tệp ảnh khác.");
      }
    }
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 font-be-vietnam">
      {/* Header */}
      <div className="relative flex items-center justify-between px-6 py-4 border-b border-[#E5EAE5] bg-white">
        <button
          type="button"
          onClick={onBack}
          aria-label="Quay lại"
          className="w-9 h-9 rounded-full bg-[#F2F5F1] hover:bg-[#E7ECE8] flex items-center justify-center text-[#26352E] border-0 cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        <h2
          id="profile-edit-dialog-title"
          className="text-[20px] font-bold text-[#26352E] m-0 text-center"
        >
          Chỉnh sửa ảnh đại diện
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

      {/* Crop Workspace */}
      <div className="flex-1 overflow-y-auto px-6 py-6 flex flex-col items-center gap-4 bg-white">
        {loadError ? (
          <div className="w-full max-w-sm p-4 rounded-xl bg-[#FFF8F7] border border-[#BA1A1A]/30 text-sm text-[#BA1A1A] text-center">
            {loadError}
          </div>
        ) : (
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onWheel={handleWheel}
            style={{ width: CROP_VIEWPORT_SIZE, height: CROP_VIEWPORT_SIZE }}
            className="relative rounded-xl overflow-hidden bg-[#F2F5F1] select-none touch-none cursor-grab active:cursor-grabbing flex items-center justify-center"
          >
            <img
              ref={imgRef}
              src={imageSrc}
              alt="Ảnh đại diện đang căn chỉnh"
              crossOrigin={isExternalUrl && !corsBlocked ? "anonymous" : undefined}
              draggable={false}
              onLoad={(e) => {
                const target = e.currentTarget;
                setNaturalSize({ width: target.naturalWidth, height: target.naturalHeight });
              }}
              onError={handleImageError}
              style={{
                width: `${geometry.renderedWidth}px`,
                height: `${geometry.renderedHeight}px`,
                maxWidth: "none",
                maxHeight: "none",
                transform: `translate3d(${geometry.offsetX}px, ${geometry.offsetY}px, 0)`,
              }}
              className="pointer-events-none select-none will-change-transform"
            />

            {/* Soft Facebook-style circular cutout mask */}
            <div
              style={{
                width: CROP_CIRCLE_SIZE,
                height: CROP_CIRCLE_SIZE,
                boxShadow: "0 0 0 9999px rgba(25, 28, 26, 0.52)",
              }}
              className="pointer-events-none absolute rounded-full border-2 border-white/95"
            />
          </div>
        )}

        <p className="text-sm text-[#516159] m-0 text-center">
          Kéo ảnh để điều chỉnh vị trí.
        </p>

        {corsBlocked && !loadError && (
          <p className="text-[13px] text-[#516159] bg-[#F2F5F1] px-3 py-2 rounded-lg m-0 text-center max-w-sm">
            Liên kết ảnh này không hỗ trợ cắt trực tiếp — bấm Lưu để sử dụng trực tiếp liên kết ảnh.
          </p>
        )}

        {/* Zoom + Reset Controls */}
        <div className="w-full max-w-sm flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => handleZoomChange(zoom - 0.15)}
            disabled={zoom <= 1 || Boolean(loadError) || corsBlocked}
            className="w-9 h-9 rounded-lg bg-[#F2F5F1] hover:bg-[#E7ECE8] border-0 flex items-center justify-center text-[#26352E] disabled:opacity-40 cursor-pointer shrink-0 transition-colors"
            aria-label="Thu nhỏ"
          >
            <ZoomOut className="w-4 h-4" />
          </button>

          <input
            type="range"
            min="1"
            max="3"
            step="0.05"
            value={zoom}
            disabled={Boolean(loadError) || corsBlocked}
            onChange={(e) => handleZoomChange(parseFloat(e.target.value))}
            aria-label="Thanh trượt thu phóng ảnh đại diện"
            className="flex-1 accent-[#2F5D4A] cursor-pointer disabled:opacity-40"
          />

          <button
            type="button"
            onClick={() => handleZoomChange(zoom + 0.15)}
            disabled={zoom >= 3 || Boolean(loadError) || corsBlocked}
            className="w-9 h-9 rounded-lg bg-[#F2F5F1] hover:bg-[#E7ECE8] border-0 flex items-center justify-center text-[#26352E] disabled:opacity-40 cursor-pointer shrink-0 transition-colors"
            aria-label="Phóng to"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setOffset({ x: 0, y: 0 });
            }}
            disabled={Boolean(loadError) || corsBlocked}
            className="px-3 h-9 rounded-lg bg-[#F2F5F1] hover:bg-[#E7ECE8] border-0 text-[13px] font-medium text-[#516159] hover:text-[#26352E] flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-40 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Đặt lại</span>
          </button>
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-[#E5EAE5] bg-white">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2.5 rounded-lg border-0 bg-[#F2F5F1] hover:bg-[#E7ECE8] text-sm font-semibold text-[#26352E] cursor-pointer transition-colors"
        >
          Hủy
        </button>
        <button
          type="button"
          onClick={handleSaveCrop}
          disabled={!naturalSize.width || saving || Boolean(loadError)}
          className="px-6 py-2.5 rounded-lg border-0 bg-[#2F5D4A] hover:bg-[#254B3C] text-white text-sm font-semibold cursor-pointer disabled:opacity-50 transition-colors"
        >
          {saving ? "Đang xử lý..." : "Lưu"}
        </button>
      </div>
    </div>
  );
}

export default function AvatarCropModal({ isOpen, imageSrc, onCancel, onConfirm }) {
  if (!isOpen || !imageSrc) return null;
  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs">
      <div className="bg-white rounded-2xl w-full max-w-md max-h-[92vh] overflow-hidden shadow-2xl border border-[#E5EAE5] flex flex-col">
        <AvatarCropView
          imageSrc={imageSrc}
          onBack={onCancel}
          onCancel={onCancel}
          onClose={onCancel}
          onConfirm={onConfirm}
        />
      </div>
    </div>
  );
}
