'use client';

import React, { useEffect, useRef, useState } from 'react';
import { X, Plus, Trash2, RotateCcw, Check, Sparkles, Flower2 } from 'lucide-react';
import { UserProfile } from '@/types/database';
import { getAvatarUrl } from '@/lib/persian-utils';

export type FlowerStyleId = 'pink' | 'rose' | 'white' | 'sunflower';

export interface PlacedFlower {
  id: string;
  /** Normalized horizontal center (0..1) */
  x: number;
  /** Normalized vertical center (0..1) */
  y: number;
  /** Diameter relative to image width (0.15..0.85), default 0.38 for large coverage */
  size: number;
  /** Rotation angle in degrees */
  rotation: number;
  style: FlowerStyleId;
}

export interface FlowerStyleConfig {
  id: FlowerStyleId;
  label: string;
  petals: number;
  petalOuter: string;
  petalMid: string;
  petalInner: string;
  veinColor: string;
  centerOuter: string;
  centerInner: string;
  pollenColor: string;
}

export const FLOWER_STYLES: Record<FlowerStyleId, FlowerStyleConfig> = {
  pink: {
    id: 'pink',
    label: 'گل صورتی (شبیه نمونه)',
    petals: 6,
    petalOuter: '#F472B6',
    petalMid: '#FB9FD0',
    petalInner: '#F9D6E8',
    veinColor: 'rgba(190, 24, 93, 0.22)',
    centerOuter: '#F59E0B',
    centerInner: '#FDE047',
    pollenColor: '#B45309',
  },
  rose: {
    id: 'rose',
    label: 'رز مرجانی',
    petals: 6,
    petalOuter: '#E11D48',
    petalMid: '#FB7185',
    petalInner: '#FFE4E6',
    veinColor: 'rgba(136, 19, 55, 0.24)',
    centerOuter: '#D97706',
    centerInner: '#FCD34D',
    pollenColor: '#92400E',
  },
  white: {
    id: 'white',
    label: 'یاس سفید',
    petals: 5,
    petalOuter: '#E5E7EB',
    petalMid: '#F9FAFB',
    petalInner: '#FFFFFF',
    veinColor: 'rgba(156, 163, 175, 0.32)',
    centerOuter: '#F59E0B',
    centerInner: '#FEF08A',
    pollenColor: '#B45309',
  },
  sunflower: {
    id: 'sunflower',
    label: 'آفتابگردان',
    petals: 10,
    petalOuter: '#D97706',
    petalMid: '#FBBF24',
    petalInner: '#FEF08A',
    veinColor: 'rgba(146, 64, 14, 0.2)',
    centerOuter: '#451A03',
    centerInner: '#78350F',
    pollenColor: '#FDE047',
  },
};

export const DEFAULT_FLOWER_SIZE = 0.38;

export function createDefaultFlower(style: FlowerStyleId = 'pink'): PlacedFlower {
  return {
    id: `flower-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    x: 0.5,
    y: 0.24,
    size: DEFAULT_FLOWER_SIZE,
    rotation: -10,
    style,
  };
}

export function drawFlowerOnCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  diameter: number,
  rotationDeg: number,
  styleId: FlowerStyleId
) {
  const config = FLOWER_STYLES[styleId] || FLOWER_STYLES.pink;
  const radius = diameter / 2;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((rotationDeg * Math.PI) / 180);

  // Soft natural drop shadow so the flower sits cleanly on hair/photo
  ctx.shadowColor = 'rgba(0, 0, 0, 0.30)';
  ctx.shadowBlur = radius * 0.22;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = radius * 0.08;

  const petalCount = config.petals;
  const petalSpread = petalCount >= 9 ? 0.26 : 0.42;

  for (let i = 0; i < petalCount; i++) {
    const angle = (i * Math.PI * 2) / petalCount;
    ctx.save();
    ctx.rotate(angle);

    // Draw plump petal extending upward along negative Y
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(
      -radius * petalSpread,
      -radius * 0.36,
      -radius * (petalSpread * 1.15),
      -radius * 0.96,
      0,
      -radius * 0.98
    );
    ctx.bezierCurveTo(
      radius * (petalSpread * 1.15),
      -radius * 0.96,
      radius * petalSpread,
      -radius * 0.36,
      0,
      0
    );
    ctx.closePath();

    const grad = ctx.createRadialGradient(0, -radius * 0.16, radius * 0.05, 0, -radius * 0.56, radius * 0.85);
    grad.addColorStop(0, config.petalInner);
    grad.addColorStop(0.5, config.petalMid);
    grad.addColorStop(1, config.petalOuter);
    ctx.fillStyle = grad;
    ctx.fill();

    // Subtle petal outline & center vein (without shadow)
    ctx.save();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.strokeStyle = config.veinColor;
    ctx.lineWidth = Math.max(1, radius * 0.025);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -radius * 0.18);
    ctx.lineTo(0, -radius * 0.65);
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  // Clear shadow before drawing flower center
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  const centerRadius = petalCount >= 9 ? radius * 0.34 : radius * 0.24;
  const centerGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, centerRadius);
  centerGrad.addColorStop(0, config.centerInner);
  centerGrad.addColorStop(0.65, config.centerOuter);
  centerGrad.addColorStop(1, config.centerOuter);

  ctx.beginPath();
  ctx.arc(0, 0, centerRadius, 0, Math.PI * 2);
  ctx.fillStyle = centerGrad;
  ctx.fill();

  // Stamen / pollen dots
  ctx.fillStyle = config.pollenColor;
  const dotCount = 8;
  for (let d = 0; d < dotCount; d++) {
    const a = (d * Math.PI * 2) / dotCount;
    const dist = centerRadius * 0.58;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * dist, Math.sin(a) * dist, Math.max(1, centerRadius * 0.13), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function FlowerSvgGraphic({ styleId }: { styleId: FlowerStyleId }) {
  const config = FLOWER_STYLES[styleId] || FLOWER_STYLES.pink;
  const gradId = `flower-grad-${styleId}`;
  const centerGradId = `flower-center-${styleId}`;
  const angles = Array.from({ length: config.petals }, (_, idx) => (idx * 360) / config.petals);
  const spread = config.petals >= 9 ? 26 : 42;
  const centerR = config.petals >= 9 ? 34 : 24;

  return (
    <svg
      viewBox="-110 -110 220 220"
      className="w-full h-full overflow-visible drop-shadow-[0_6px_12px_rgba(0,0,0,0.32)] pointer-events-none"
    >
      <defs>
        <radialGradient id={gradId} cx="50%" cy="80%" r="85%">
          <stop offset="0%" stopColor={config.petalInner} />
          <stop offset="50%" stopColor={config.petalMid} />
          <stop offset="100%" stopColor={config.petalOuter} />
        </radialGradient>
        <radialGradient id={centerGradId} cx="50%" cy="50%" r="55%">
          <stop offset="0%" stopColor={config.centerInner} />
          <stop offset="100%" stopColor={config.centerOuter} />
        </radialGradient>
      </defs>

      {angles.map((angle) => (
        <g key={angle} transform={`rotate(${angle})`}>
          <path
            d={`M 0 0 C ${-spread} -36 ${-spread * 1.15} -96 0 -98 C ${spread * 1.15} -96 ${spread} -36 0 0 Z`}
            fill={`url(#${gradId})`}
            stroke={config.veinColor}
            strokeWidth="2.5"
          />
          <line
            x1="0"
            y1="-18"
            x2="0"
            y2="-65"
            stroke={config.veinColor}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </g>
      ))}

      <circle cx="0" cy="0" r={centerR} fill={`url(#${centerGradId})`} />
      {Array.from({ length: 8 }, (_, d) => {
        const a = (d * Math.PI * 2) / 8;
        const dist = centerR * 0.58;
        return (
          <circle
            key={d}
            cx={Math.cos(a) * dist}
            cy={Math.sin(a) * dist}
            r={centerR * 0.13}
            fill={config.pollenColor}
          />
        );
      })}
    </svg>
  );
}

interface AdminAvatarFlowerModalProps {
  user: UserProfile | null;
  onClose: () => void;
  onSave: (editedDataUrl: string) => Promise<void>;
}

export default function AdminAvatarFlowerModal({
  user,
  onClose,
  onSave,
}: AdminAvatarFlowerModalProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [flowers, setFlowers] = useState<PlacedFlower[]>(() => [createDefaultFlower('pink')]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      const initial = createDefaultFlower('pink');
      setFlowers([initial]);
      setSelectedId(initial.id);
      setError(null);
    }
  }, [user]);

  if (!user) return null;

  const selectedFlower = flowers.find((f) => f.id === selectedId) || flowers[0];

  const updateSelected = (patch: Partial<PlacedFlower>) => {
    if (!selectedFlower) return;
    setFlowers((prev) =>
      prev.map((f) => (f.id === selectedFlower.id ? { ...f, ...patch } : f))
    );
  };

  const clampNormalized = (val: number) => Math.max(0.05, Math.min(0.95, val));

  const getNormalizedCoords = (clientX: number, clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return null;
    return {
      x: clampNormalized((clientX - rect.left) / rect.width),
      y: clampNormalized((clientY - rect.top) / rect.height),
    };
  };

  const handleContainerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const coords = getNormalizedCoords(e.clientX, e.clientY);
    if (!coords) return;
    updateSelected({ x: coords.x, y: coords.y });
    if (selectedFlower) {
      setDraggingId(selectedFlower.id);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore in synthetic test environments
      }
    }
  };

  const handleFlowerPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    flowerId: string
  ) => {
    e.stopPropagation();
    setSelectedId(flowerId);
    setDraggingId(flowerId);
    try {
      containerRef.current?.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleContainerPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingId) return;
    const coords = getNormalizedCoords(e.clientX, e.clientY);
    if (!coords) return;
    setFlowers((prev) =>
      prev.map((f) => (f.id === draggingId ? { ...f, x: coords.x, y: coords.y } : f))
    );
  };

  const handleContainerPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingId) {
      setDraggingId(null);
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
  };

  const handleAddFlower = () => {
    const newFlower: PlacedFlower = {
      id: `flower-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      x: Math.min(0.8, (selectedFlower?.x ?? 0.5) + 0.14),
      y: Math.min(0.8, (selectedFlower?.y ?? 0.28) + 0.08),
      size: selectedFlower?.size ?? DEFAULT_FLOWER_SIZE,
      rotation: 12,
      style: selectedFlower?.style ?? 'pink',
    };
    setFlowers((prev) => [...prev, newFlower]);
    setSelectedId(newFlower.id);
  };

  const handleRemoveSelected = () => {
    if (flowers.length <= 1 || !selectedFlower) return;
    const remaining = flowers.filter((f) => f.id !== selectedFlower.id);
    setFlowers(remaining);
    setSelectedId(remaining[0].id);
  };

  const handleReset = () => {
    const initial = createDefaultFlower('pink');
    setFlowers([initial]);
    setSelectedId(initial.id);
  };

  const handleSave = async () => {
    setIsSaving(true);
    setError(null);
    try {
      const sourceUrl = getAvatarUrl(user.avatar_url);
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        if (!sourceUrl.startsWith('data:') && !sourceUrl.startsWith('/')) {
          image.crossOrigin = 'anonymous';
        }
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('بارگذاری تصویر کاربر با خطا مواجه شد.'));
        image.src = sourceUrl;
      });

      const naturalW = img.naturalWidth || img.width || 600;
      const naturalH = img.naturalHeight || img.height || 600;
      const maxDim = 640;
      const scale = Math.min(1, maxDim / Math.max(naturalW, naturalH));
      const targetW = Math.max(200, Math.round(naturalW * scale));
      const targetH = Math.max(200, Math.round(naturalH * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('مرورگر از ویرایشگر تصویر پشتیبانی نمی‌کند.');
      }

      ctx.drawImage(img, 0, 0, targetW, targetH);

      for (const flower of flowers) {
        drawFlowerOnCanvas(
          ctx,
          flower.x * targetW,
          flower.y * targetH,
          flower.size * targetW,
          flower.rotation,
          flower.style
        );
      }

      const exportedDataUrl = canvas.toDataURL('image/jpeg', 0.86);
      await onSave(exportedDataUrl);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'خطا در ذخیره تصویر ویرایش‌شده.');
    } finally {
      setIsSaving(false);
    }
  };

  const sizePercent = Math.round((selectedFlower?.size ?? DEFAULT_FLOWER_SIZE) * 100);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in text-right overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-3xl max-w-2xl w-full border border-[#EADFD5] shadow-2xl overflow-hidden my-4"
      >
        {/* Modal Header */}
        <div className="px-6 py-4 bg-[#FAF7F4] border-b border-[#EADFD5] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-pink-100 text-pink-600 flex items-center justify-center">
              <Flower2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-gray-900">
                افزودن گل روی عکس پروفایل «{user.full_name}»
              </h3>
              <p className="text-[11px] text-gray-500">
                روی تصویر کلیک کنید یا گل را بکشید تا دقیقاً روی سر/مو قرار بگیرد.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="بستن ویرایشگر عکس"
            className="p-2 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* Interactive Photo Preview Canvas */}
          <div className="md:col-span-7 flex flex-col items-center space-y-2.5">
            <div
              ref={containerRef}
              onPointerDown={handleContainerPointerDown}
              onPointerMove={handleContainerPointerMove}
              onPointerUp={handleContainerPointerUp}
              onPointerCancel={handleContainerPointerUp}
              className="relative w-full max-w-[340px] rounded-2xl overflow-hidden border-2 border-[#EADFD5] shadow-lg bg-gray-900 select-none touch-none cursor-crosshair"
            >
              <img
                src={getAvatarUrl(user.avatar_url)}
                alt={user.full_name}
                draggable={false}
                className="w-full h-auto block pointer-events-none select-none"
              />

              {flowers.map((flower) => {
                const isSelected = flower.id === selectedFlower?.id;
                const widthPercent = `${flower.size * 100}%`;
                return (
                  <div
                    key={flower.id}
                    role="button"
                    aria-label="گل روی تصویر"
                    onPointerDown={(e) => handleFlowerPointerDown(e, flower.id)}
                    style={{
                      left: `${flower.x * 100}%`,
                      top: `${flower.y * 100}%`,
                      width: widthPercent,
                      aspectRatio: '1 / 1',
                      transform: `translate(-50%, -50%) rotate(${flower.rotation}deg)`,
                    }}
                    className={`absolute cursor-grab active:cursor-grabbing rounded-full transition-shadow ${
                      isSelected ? 'ring-2 ring-white/90 ring-offset-2 ring-offset-pink-500/40' : ''
                    }`}
                  >
                    <FlowerSvgGraphic styleId={flower.style} />
                  </div>
                );
              })}
            </div>

            <span className="text-[11px] text-gray-500 font-medium text-center">
              تعداد گل‌های قرار داده شده: {flowers.length} — برای جابه‌جایی بکشید یا روی نقطه دلخواه بزنید.
            </span>
          </div>

          {/* Controls */}
          <div className="md:col-span-5 space-y-4">
            {/* Flower Style Selector */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-gray-700">نوع گل:</label>
              <div className="grid grid-cols-2 gap-1.5">
                {Object.values(FLOWER_STYLES).map((st) => {
                  const active = selectedFlower?.style === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => updateSelected({ style: st.id })}
                      className={`px-2.5 py-2 rounded-xl text-[11px] font-bold border transition-all flex items-center gap-1.5 ${
                        active
                          ? 'bg-pink-50 border-pink-400 text-pink-900 shadow-2xs'
                          : 'bg-[#FAF7F4] border-[#EADFD5] text-gray-700 hover:bg-white'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/10"
                        style={{ backgroundColor: st.petalOuter }}
                      />
                      <span className="truncate">{st.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Size Slider + Large Presets */}
            <div className="space-y-2 bg-[#FAF7F4] p-3.5 rounded-2xl border border-[#EADFD5]">
              <div className="flex items-center justify-between text-xs font-bold text-gray-800">
                <label htmlFor="flower-size-slider">اندازه گل:</label>
                <span className="text-pink-600">{sizePercent}٪</span>
              </div>
              <input
                id="flower-size-slider"
                type="range"
                min={18}
                max={75}
                value={sizePercent}
                onChange={(e) => updateSelected({ size: Number(e.target.value) / 100 })}
                className="w-full accent-pink-600 cursor-pointer"
              />
              <div className="grid grid-cols-3 gap-1.5 pt-1">
                {[
                  { label: 'متوسط', val: 0.25 },
                  { label: 'بزرگ', val: 0.38 },
                  { label: 'خیلی بزرگ', val: 0.56 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => updateSelected({ size: preset.val })}
                    className={`py-1.5 rounded-lg text-[10px] font-bold border transition-colors ${
                      Math.abs((selectedFlower?.size ?? 0) - preset.val) < 0.03
                        ? 'bg-pink-600 text-white border-pink-600'
                        : 'bg-white text-gray-600 border-gray-200 hover:border-pink-300'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Rotation Slider */}
            <div className="space-y-1.5 bg-[#FAF7F4] p-3.5 rounded-2xl border border-[#EADFD5]">
              <div className="flex items-center justify-between text-xs font-bold text-gray-800">
                <label htmlFor="flower-rotation-slider">چرخش:</label>
                <span className="text-gray-600 font-mono" dir="ltr">
                  {selectedFlower?.rotation ?? 0}°
                </span>
              </div>
              <input
                id="flower-rotation-slider"
                type="range"
                min={-180}
                max={180}
                value={selectedFlower?.rotation ?? 0}
                onChange={(e) => updateSelected({ rotation: Number(e.target.value) })}
                className="w-full accent-[#C25E38] cursor-pointer"
              />
            </div>

            {/* Multiple Flower Actions */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleAddFlower}
                className="flex-1 px-3 py-2 bg-pink-50 hover:bg-pink-100 text-pink-800 border border-pink-200 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>افزودن گل دیگر</span>
              </button>

              {flowers.length > 1 && (
                <button
                  type="button"
                  onClick={handleRemoveSelected}
                  className="px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold flex items-center gap-1 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>حذف گل</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleReset}
                title="بازنشانی"
                className="px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold flex items-center gap-1 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>بازنشانی</span>
              </button>
            </div>

            {error && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold">
                {error}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-[#FAF7F4] border-t border-[#EADFD5] flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="px-5 py-2.5 bg-white hover:bg-gray-100 text-gray-700 border border-gray-200 font-bold rounded-xl text-xs transition-colors"
          >
            انصراف
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="px-6 py-2.5 bg-[#1E5647] hover:bg-[#164337] disabled:opacity-60 text-white font-bold rounded-xl text-xs shadow-md transition-colors flex items-center gap-1.5"
          >
            {isSaving ? (
              <>
                <Sparkles className="w-4 h-4 animate-spin" />
                <span>در حال ذخیره عکس...</span>
              </>
            ) : (
              <>
                <Check className="w-4 h-4" />
                <span>ذخیره روی پروفایل کاربر</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
