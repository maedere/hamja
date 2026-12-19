'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Check,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  RotateCw,
  FlipHorizontal2,
  Move,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { toPersianDigits } from '@/lib/persian-utils';

export interface AvatarCropTransform {
  offsetX: number;
  offsetY: number;
  zoom: number;
  rotation: number;
  flipX: boolean;
  stageSize: number;
  naturalWidth: number;
  naturalHeight: number;
}

export function computeAvatarDisplayMetrics(
  naturalWidth: number,
  naturalHeight: number,
  stageSize: number,
  zoom: number
) {
  const safeW = Math.max(1, naturalWidth);
  const safeH = Math.max(1, naturalHeight);
  const safeStage = Math.max(160, stageSize);
  const coverScale = Math.max(safeStage / safeW, safeStage / safeH);
  return {
    coverScale,
    dispW: safeW * coverScale * zoom,
    dispH: safeH * coverScale * zoom,
  };
}

export function renderCroppedAvatarToCanvas(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  transform: AvatarCropTransform,
  outputSize = 512
) {
  const {
    offsetX,
    offsetY,
    zoom,
    rotation,
    flipX,
    stageSize,
    naturalWidth,
    naturalHeight,
  } = transform;

  const safeStage = Math.max(160, stageSize);
  const ratio = outputSize / safeStage;
  const { dispW, dispH } = computeAvatarDisplayMetrics(
    naturalWidth,
    naturalHeight,
    safeStage,
    zoom
  );

  ctx.save();
  ctx.fillStyle = '#141210';
  ctx.fillRect(0, 0, outputSize, outputSize);
  ctx.translate(outputSize / 2 + offsetX * ratio, outputSize / 2 + offsetY * ratio);
  ctx.rotate((rotation * Math.PI) / 180);
  ctx.scale(flipX ? -1 : 1, 1);
  ctx.drawImage(
    source,
    (-dispW * ratio) / 2,
    (-dispH * ratio) / 2,
    dispW * ratio,
    dispH * ratio
  );
  ctx.restore();
}

interface AvatarCropModalProps {
  imageSrc: string | null;
  onCancel: () => void;
  onConfirm: (croppedDataUrl: string) => void | Promise<void>;
  confirmLabel?: string;
}

export default function AvatarCropModal({
  imageSrc,
  onCancel,
  onConfirm,
  confirmLabel = 'تایید و ذخیره عکس',
}: AvatarCropModalProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const dragStartRef = useRef<{
    pointerX: number;
    pointerY: number;
    startOffsetX: number;
    startOffsetY: number;
  } | null>(null);

  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({ w: 600, h: 600 });
  const [stageSize, setStageSize] = useState<number>(288);
  const [zoom, setZoom] = useState<number>(1.05);
  const [rotation, setRotation] = useState<number>(0);
  const [flipX, setFlipX] = useState<boolean>(false);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!imageSrc) return;
    setZoom(1.05);
    setRotation(0);
    setFlipX(false);
    setOffset({ x: 0, y: 0 });
    setError(null);

    if (typeof Image !== 'undefined') {
      const img = new Image();
      img.onload = () => {
        setNaturalSize({
          w: img.naturalWidth || img.width || 600,
          h: img.naturalHeight || img.height || 600,
        });
      };
      img.src = imageSrc;
    }
  }, [imageSrc]);

  useEffect(() => {
    if (!imageSrc) return;
    const measure = () => {
      const w = stageRef.current?.clientWidth;
      if (w && w > 0) setStageSize(w);
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [imageSrc]);

  if (!imageSrc) return null;

  const { dispW, dispH } = computeAvatarDisplayMetrics(
    naturalSize.w,
    naturalSize.h,
    stageSize,
    zoom
  );

  const clampOffset = (nextX: number, nextY: number, z = zoom, rot = rotation) => {
    const metrics = computeAvatarDisplayMetrics(naturalSize.w, naturalSize.h, stageSize, z);
    const rad = (rot * Math.PI) / 180;
    const rotatedW =
      Math.abs(metrics.dispW * Math.cos(rad)) + Math.abs(metrics.dispH * Math.sin(rad));
    const rotatedH =
      Math.abs(metrics.dispW * Math.sin(rad)) + Math.abs(metrics.dispH * Math.cos(rad));
    const maxX = Math.max(24, (rotatedW - stageSize) / 2 + 12);
    const maxY = Math.max(24, (rotatedH - stageSize) / 2 + 12);
    return {
      x: Math.max(-maxX, Math.min(maxX, nextX)),
      y: Math.max(-maxY, Math.min(maxY, nextY)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStartRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      startOffsetX: offset.x,
      startOffsetY: offset.y,
    };
    setIsDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore in synthetic environments
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.pointerX;
    const dy = e.clientY - dragStartRef.current.pointerY;
    setOffset(
      clampOffset(
        dragStartRef.current.startOffsetX + dx,
        dragStartRef.current.startOffsetY + dy
      )
    );
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartRef.current) {
      dragStartRef.current = null;
      setIsDragging(false);
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const nextZoom = Math.max(1, Math.min(3, Number((zoom - e.deltaY * 0.0015).toFixed(2))));
    setZoom(nextZoom);
    setOffset((prev) => clampOffset(prev.x, prev.y, nextZoom, rotation));
  };

  const handleZoomChange = (nextZoom: number) => {
    const clamped = Math.max(1, Math.min(3, nextZoom));
    setZoom(clamped);
    setOffset((prev) => clampOffset(prev.x, prev.y, clamped, rotation));
  };

  const handleRotationChange = (nextRot: number) => {
    const normalized = Math.max(-180, Math.min(180, nextRot));
    setRotation(normalized);
    setOffset((prev) => clampOffset(prev.x, prev.y, zoom, normalized));
  };

  const handleRotate90 = () => {
    const next = rotation + 90 > 180 ? rotation - 270 : rotation + 90;
    handleRotationChange(next);
  };

  const handleReset = () => {
    setZoom(1.05);
    setRotation(0);
    setFlipX(false);
    setOffset({ x: 0, y: 0 });
  };

  const handleConfirmClick = async () => {
    setIsSaving(true);
    setError(null);
    try {
      const probeCanvas = document.createElement('canvas');
      const probeCtx = probeCanvas.getContext('2d');
      if (!probeCtx || typeof Image === 'undefined') {
        await onConfirm(imageSrc);
        return;
      }

      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Image decode timeout')), 2500);
        const image = new Image();
        image.onload = () => {
          clearTimeout(timer);
          resolve(image);
        };
        image.onerror = () => {
          clearTimeout(timer);
          reject(new Error('تصویر قابل پردازش نیست.'));
        };
        image.src = imageSrc;
      });

      const outSize = 512;
      const canvas = document.createElement('canvas');
      canvas.width = outSize;
      canvas.height = outSize;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        await onConfirm(imageSrc);
        return;
      }

      renderCroppedAvatarToCanvas(
        ctx,
        img,
        {
          offsetX: offset.x,
          offsetY: offset.y,
          zoom,
          rotation,
          flipX,
          stageSize: stageRef.current?.clientWidth || stageSize,
          naturalWidth: img.naturalWidth || img.width || naturalSize.w,
          naturalHeight: img.naturalHeight || img.height || naturalSize.h,
        },
        outSize
      );

      const exported = canvas.toDataURL('image/jpeg', 0.86);
      await onConfirm(exported || imageSrc);
    } catch (err: any) {
      if (err?.message === 'Image decode timeout') {
        await onConfirm(imageSrc);
      } else {
        setError(err?.message || 'خطا در برش و ذخیره عکس پروفایل.');
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-fade-in text-right overflow-y-auto"
      onClick={onCancel}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-[28px] bg-[#171513] text-white border border-white/10 shadow-2xl overflow-hidden my-auto"
      >
        {/* Top Header */}
        <div className="px-5 py-4 border-b border-white/10 bg-white/[0.03] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSaving}
            aria-label="بستن برش تصویر"
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white/80 hover:text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="text-center">
            <h3 className="text-sm sm:text-base font-black text-white">
              تنظیم کادر و برش عکس پروفایل
            </h3>
            <p className="text-[11px] text-white/60">
              تصویر را بکشید تا دقیقاً بخش دلخواه داخل دایره قرار بگیرد
            </p>
          </div>

          <button
            type="button"
            onClick={handleReset}
            disabled={isSaving}
            title="بازنشانی کادر"
            className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-bold text-white/85 flex items-center gap-1 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">بازنشانی</span>
          </button>
        </div>

        {/* Crop Viewport */}
        <div className="px-5 pt-5 pb-4 flex flex-col items-center gap-4">
          <div
            ref={stageRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onWheel={handleWheel}
            className="relative w-[264px] h-[264px] sm:w-[300px] sm:h-[300px] rounded-2xl overflow-hidden bg-[#0D0B0A] border border-white/10 shadow-inner touch-none select-none cursor-grab active:cursor-grabbing"
          >
            <img
              src={imageSrc}
              alt="پیش‌نمایش برش عکس پروفایل"
              draggable={false}
              style={{
                width: `${dispW}px`,
                height: `${dispH}px`,
                maxWidth: 'none',
                maxHeight: 'none',
                transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px)) rotate(${rotation}deg) scaleX(${flipX ? -1 : 1})`,
              }}
              className="absolute left-1/2 top-1/2 pointer-events-none select-none"
            />

            {/* Circular Crop Mask */}
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
              <div className="w-[88%] h-[88%] rounded-full border-2 border-white/95 shadow-[0_0_0_9999px_rgba(12,10,9,0.68)] relative overflow-hidden">
                {/* Subtle rule-of-thirds guides visible when adjusting */}
                <div
                  className={`absolute inset-0 transition-opacity duration-200 ${
                    isDragging ? 'opacity-65' : 'opacity-20'
                  }`}
                >
                  <div className="absolute inset-y-0 left-1/3 w-px bg-white/40" />
                  <div className="absolute inset-y-0 left-2/3 w-px bg-white/40" />
                  <div className="absolute inset-x-0 top-1/3 h-px bg-white/40" />
                  <div className="absolute inset-x-0 top-2/3 h-px bg-white/40" />
                </div>
              </div>
            </div>

            <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-xs text-[10px] text-white/85 font-semibold flex items-center gap-1 pointer-events-none whitespace-nowrap">
              <Move className="w-3 h-3 text-[#F29C7A]" />
              <span>برای جابه‌جایی تصویر را بکشید</span>
            </div>
          </div>

          {/* Controls Panel */}
          <div className="w-full rounded-2xl bg-white/[0.06] border border-white/10 p-3.5 sm:p-4 space-y-3.5">
            {/* Zoom Control */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold text-white/90">
                <label htmlFor="avatar-crop-zoom" className="flex items-center gap-1.5">
                  <ZoomIn className="w-3.5 h-3.5 text-[#F29C7A]" />
                  <span>بزرگ‌نمایی کادر</span>
                </label>
                <span className="text-[11px] font-mono text-[#F29C7A]" dir="ltr">
                  {Math.round(zoom * 100)}%
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  aria-label="کوچک‌نمایی"
                  onClick={() => handleZoomChange(Number((zoom - 0.15).toFixed(2)))}
                  className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/80 shrink-0 transition-colors"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <input
                  id="avatar-crop-zoom"
                  type="range"
                  min={1}
                  max={3}
                  step={0.02}
                  value={zoom}
                  onChange={(e) => handleZoomChange(Number(e.target.value))}
                  className="w-full accent-[#C25E38] cursor-pointer"
                />
                <button
                  type="button"
                  aria-label="بزرگ‌نمایی"
                  onClick={() => handleZoomChange(Number((zoom + 0.15).toFixed(2)))}
                  className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/80 shrink-0 transition-colors"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Straighten / Rotation Ruler + Quick Flip & 90° Turn */}
            <div className="space-y-2 pt-2 border-t border-white/10">
              <div className="flex items-center justify-between text-xs font-bold text-white/90">
                <label htmlFor="avatar-crop-rotation">تراز و چرخش</label>
                <span className="text-[11px] font-mono text-white/75" dir="ltr">
                  {toPersianDigits(rotation)}°
                </span>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setFlipX((prev) => !prev)}
                  title="قرینه افقی"
                  aria-label="قرینه افقی"
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border transition-colors ${
                    flipX
                      ? 'bg-[#C25E38] border-[#C25E38] text-white'
                      : 'bg-white/10 border-white/10 text-white/85 hover:bg-white/20'
                  }`}
                >
                  <FlipHorizontal2 className="w-4 h-4" />
                </button>

                <div className="relative flex-1 py-1.5 px-2 rounded-xl bg-black/30 border border-white/10">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none flex items-center justify-between px-1 opacity-40"
                  >
                    {Array.from({ length: 21 }, (_, idx) => (
                      <span
                        key={idx}
                        className={`w-px rounded-full ${
                          idx === 10
                            ? 'h-3.5 bg-[#C25E38] opacity-100'
                            : idx % 5 === 0
                            ? 'h-2.5 bg-white'
                            : 'h-1.5 bg-white/70'
                        }`}
                      />
                    ))}
                  </div>
                  <input
                    id="avatar-crop-rotation"
                    type="range"
                    min={-180}
                    max={180}
                    step={1}
                    value={rotation}
                    onChange={(e) => handleRotationChange(Number(e.target.value))}
                    className="w-full accent-[#C25E38] cursor-pointer mt-0.5 block"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleRotate90}
                  title="چرخش ۹۰ درجه"
                  aria-label="چرخش ۹۰ درجه"
                  className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-white/85 flex items-center justify-center shrink-0 transition-colors"
                >
                  <RotateCw className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {error && (
            <div className="w-full p-2.5 rounded-xl bg-rose-500/20 border border-rose-400/40 text-xs text-rose-200 font-semibold">
              {error}
            </div>
          )}
        </div>

        {/* Footer: Modesty Notice Next to Confirm Button */}
        <div className="px-5 py-4 bg-white/[0.04] border-t border-white/10 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2 rounded-2xl bg-amber-500/15 border border-amber-400/35 px-3 py-2 text-[11px] text-amber-100 font-semibold leading-relaxed flex-1">
            <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            <span>
              لطفاً تصویر انتخابی با رعایت شئونات اسلامی (پوشش مناسب و داشتن روسری برای بانوان) باشد.
            </span>
          </div>

          <div className="flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={onCancel}
              disabled={isSaving}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white/85 text-xs font-bold transition-colors"
            >
              انصراف
            </button>
            <button
              type="button"
              onClick={handleConfirmClick}
              disabled={isSaving}
              className="px-5 py-2.5 rounded-xl bg-[#C25E38] hover:bg-[#A84E2D] disabled:opacity-60 text-white text-xs font-black shadow-lg transition-colors flex items-center gap-1.5"
            >
              {isSaving ? (
                <>
                  <Sparkles className="w-4 h-4 animate-spin" />
                  <span>در حال ذخیره...</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>{confirmLabel}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
