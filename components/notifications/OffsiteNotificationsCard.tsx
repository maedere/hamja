'use client';

import React, { useState, useEffect } from 'react';
import { Mail, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';

interface OffsiteNotificationsCardProps {
  compact?: boolean;
}

export default function OffsiteNotificationsCard({
  compact = false,
}: OffsiteNotificationsCardProps) {
  const { currentUser, updateUserProfile } = useAuth();

  const [emailInput, setEmailInput] = useState(currentUser?.email || '');
  const [emailStatus, setEmailStatus] = useState<'idle' | 'saving' | 'error'>('idle');
  const [emailError, setEmailError] = useState<string | null>(null);

  useEffect(() => {
    setEmailInput(currentUser?.email || '');
  }, [currentUser?.email]);

  if (!currentUser) return null;

  const hasEmail = Boolean(currentUser.email?.trim());

  // On /requests (compact mode), hide the prompt once the user has saved an email
  if (compact && hasEmail) {
    return null;
  }

  const handleSaveEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = emailInput.trim().toLowerCase();

    if (!clean) {
      setEmailStatus('error');
      setEmailError('لطفاً ایمیل خود را وارد کنید.');
      return;
    }

    if (clean.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean)) {
      setEmailStatus('error');
      setEmailError('فرمت ایمیل معتبر نیست (مثال: name@gmail.com).');
      return;
    }

    setEmailError(null);
    setEmailStatus('saving');
    try {
      await updateUserProfile({ email: clean });
      setEmailStatus('idle');
    } catch {
      setEmailStatus('error');
      setEmailError('خطا در ذخیره ایمیل. لطفاً دوباره تلاش کنید.');
    }
  };

  return (
    <div
      id="notifications"
      className={`rounded-2xl border border-[#EADFD5] bg-[#F9F8F6] ${
        compact ? 'p-4 mb-6' : 'p-4 sm:p-5'
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span className="text-xs sm:text-sm font-black text-gray-900 flex items-center gap-1.5">
          <Mail className="w-4 h-4 text-[#C25E38]" />
          <span>اطلاع‌رسانی ایمیلی</span>
        </span>
        {hasEmail && (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#1E5647] bg-[#EBF5F1] px-2.5 py-0.5 rounded-full border border-[#1E5647]/20">
            <CheckCircle2 className="w-3 h-3" />
            <span>ثبت‌شده</span>
          </span>
        )}
      </div>

      {hasEmail ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <p className="text-[11px] text-gray-600">
            اطلاع‌رسانی درخواست‌ها به{' '}
            <span dir="ltr" className="font-mono font-bold text-gray-800">
              {currentUser.email}
            </span>{' '}
            ارسال می‌شود.
          </p>
          <span className="text-[11px] text-gray-500 shrink-0">
            تغییر ایمیل از بخش «ویرایش مشخصات»
          </span>
        </div>
      ) : (
        <form onSubmit={handleSaveEmail} className="space-y-2.5">
          <p className="text-[11px] text-gray-600">
            برای اطلاع از درخواست‌های جدید و تأیید هویت، ایمیل خود را وارد کنید (محرمانه می‌ماند).
          </p>
          <div className="flex items-center gap-2">
            <input
              type="email"
              dir="ltr"
              aria-label="ایمیل اطلاع‌رسانی"
              value={emailInput}
              onChange={(e) => {
                setEmailInput(e.target.value);
                setEmailError(null);
                if (emailStatus !== 'idle') setEmailStatus('idle');
              }}
              placeholder="name@gmail.com"
              className="flex-1 px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-mono text-gray-800 outline-none focus:border-[#C25E38]"
            />
            <button
              type="submit"
              disabled={emailStatus === 'saving'}
              className="px-4 py-2 bg-[#C25E38] hover:bg-[#A84E2D] disabled:opacity-60 text-white text-xs font-bold rounded-xl transition-colors shrink-0"
            >
              {emailStatus === 'saving' ? 'در حال ذخیره...' : 'ذخیره ایمیل'}
            </button>
          </div>
          {emailError && (
            <p className="text-[11px] text-red-600 font-semibold">{emailError}</p>
          )}
        </form>
      )}
    </div>
  );
}
