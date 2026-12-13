'use client';

import React, { useState, useEffect } from 'react';
import {
  Bell,
  Mail,
  Send,
  CheckCircle2,
  ExternalLink,
  RefreshCw,
  Unlink,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';

interface OffsiteNotificationsCardProps {
  compact?: boolean;
}

export default function OffsiteNotificationsCard({
  compact = false,
}: OffsiteNotificationsCardProps) {
  const { currentUser, updateUserProfile, refreshCurrentUser } = useAuth();

  const [emailInput, setEmailInput] = useState(currentUser?.email || '');
  const [emailStatus, setEmailStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [emailError, setEmailError] = useState<string | null>(null);

  const [isLinkingTelegram, setIsLinkingTelegram] = useState(false);
  const [isDisconnectingTelegram, setIsDisconnectingTelegram] = useState(false);
  const [isCheckingTelegram, setIsCheckingTelegram] = useState(false);
  const [pendingTelegramUrl, setPendingTelegramUrl] = useState<string | null>(null);
  const [telegramNotice, setTelegramNotice] = useState<string | null>(null);

  useEffect(() => {
    setEmailInput(currentUser?.email || '');
  }, [currentUser?.email]);

  // Auto-refresh user state when returning from Telegram tab
  useEffect(() => {
    if (!pendingTelegramUrl || currentUser?.telegram_chat_id) return;

    const handleFocus = () => {
      refreshCurrentUser().catch(() => {});
    };

    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [pendingTelegramUrl, currentUser?.telegram_chat_id, refreshCurrentUser]);

  useEffect(() => {
    if (currentUser?.telegram_chat_id && pendingTelegramUrl) {
      setPendingTelegramUrl(null);
      setTelegramNotice(null);
    }
  }, [currentUser?.telegram_chat_id, pendingTelegramUrl]);

  if (!currentUser) return null;

  const isTelegramConnected = Boolean(currentUser.telegram_chat_id);
  const hasEmail = Boolean(currentUser.email);

  // In compact mode (used on /requests), hide if both channels are already connected
  if (compact && isTelegramConnected && hasEmail) {
    return null;
  }

  const handleSaveEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = emailInput.trim().toLowerCase();

    if (clean && (clean.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean))) {
      setEmailStatus('error');
      setEmailError('فرمت ایمیل وارد شده معتبر نیست (مثال: name@gmail.com).');
      return;
    }

    setEmailError(null);
    setEmailStatus('saving');
    try {
      await updateUserProfile({ email: clean });
      setEmailStatus('saved');
      setTimeout(() => setEmailStatus('idle'), 2500);
    } catch {
      setEmailStatus('error');
      setEmailError('خطا در ذخیره ایمیل. لطفاً دوباره تلاش کنید.');
    }
  };

  const handleConnectTelegram = async () => {
    setTelegramNotice(null);
    setIsLinkingTelegram(true);
    try {
      const res = await fetch('/api/telegram/link', { method: 'POST' });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setTelegramNotice(data?.error || 'خطا در ساخت لینک اتصال تلگرام.');
        return;
      }

      if (!data.botConfigured || !data.linkUrl) {
        setTelegramNotice(
          'ربات تلگرام هم‌بام هنوز در تنظیمات سرور فعال نشده است. پس از فعال‌سازی ربات توسط مدیر، از همین دکمه می‌توانید متصل شوید؛ فعلاً می‌توانید ایمیل خود را ثبت کنید.'
        );
        return;
      }

      setPendingTelegramUrl(data.linkUrl);
      if (typeof window !== 'undefined' && typeof window.open === 'function') {
        try {
          window.open(data.linkUrl, '_blank', 'noopener,noreferrer');
        } catch {
          // Popup blocked — direct link below handles it cleanly
        }
      }
    } catch {
      setTelegramNotice('خطا در ارتباط با سرور برای ساخت لینک تلگرام.');
    } finally {
      setIsLinkingTelegram(false);
    }
  };

  const handleCheckTelegramStatus = async () => {
    setIsCheckingTelegram(true);
    try {
      const updated = await refreshCurrentUser();
      if (updated?.telegram_chat_id) {
        setPendingTelegramUrl(null);
        setTelegramNotice(null);
      } else {
        setTelegramNotice(
          'هنوز اتصال تأیید نشده است. لطفاً پس از باز کردن ربات در تلگرام، دکمه Start را بزنید و دوباره بررسی کنید.'
        );
      }
    } finally {
      setIsCheckingTelegram(false);
    }
  };

  const handleDisconnectTelegram = async () => {
    setIsDisconnectingTelegram(true);
    setTelegramNotice(null);
    try {
      const res = await fetch('/api/telegram/link', { method: 'DELETE' });
      if (res.ok) {
        await refreshCurrentUser();
        setPendingTelegramUrl(null);
      }
    } finally {
      setIsDisconnectingTelegram(false);
    }
  };

  return (
    <div
      id="notifications"
      className={`rounded-3xl border border-[#EADFD5] bg-white shadow-sm ${
        compact ? 'p-4 sm:p-5 mb-6' : 'mt-6 p-4 sm:p-6'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 mb-4 border-b border-gray-100">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-[#EBF5F1] text-[#1E5647] flex items-center justify-center shrink-0">
            <Bell className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs sm:text-sm font-black text-gray-900">
              اطلاع‌رسانی خودکار وقتی داخل سایت نیستید
            </h3>
            <p className="text-[11px] text-gray-500">
              باخبر شدن فوری از درخواست اقامت جدید، تأیید یا رد درخواست و نتیجه احراز هویت
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {isTelegramConnected && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-50 text-sky-800 border border-sky-200 text-[10px] font-bold">
              <CheckCircle2 className="w-3 h-3 text-sky-600" />
              <span>تلگرام متصل</span>
            </span>
          )}
          {hasEmail && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EBF5F1] text-[#1E5647] border border-[#1E5647]/20 text-[10px] font-bold">
              <CheckCircle2 className="w-3 h-3" />
              <span>ایمیل ثبت‌شده</span>
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Channel 1: Telegram Bot */}
        <div className="p-4 rounded-2xl bg-[#F9F8F6] border border-[#EADFD5] flex flex-col justify-between space-y-3">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-gray-800 flex items-center gap-1.5">
                <Send className="w-3.5 h-3.5 text-sky-600" />
                <span>اعلان فوری در ربات تلگرام هم‌بام</span>
              </span>
              {isTelegramConnected && (
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                  فعال
                </span>
              )}
            </div>
            <p className="text-[11px] text-gray-600 leading-relaxed">
              {isTelegramConnected
                ? `پیام‌های هم‌بام مستقیماً به حساب تلگرام شما${
                    currentUser.telegram_username ? ` (@${currentUser.telegram_username})` : ''
                  } ارسال می‌شود.`
                : 'با یک کلیک ربات تلگرام را باز کنید و Start بزنید تا پیام‌ها بدون نیاز به سر زدن به سایت به دستتان برسد.'}
            </p>
          </div>

          {isTelegramConnected ? (
            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-[11px] font-bold text-[#1E5647] flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>اتصال تلگرام برقرار است</span>
              </span>
              <button
                type="button"
                disabled={isDisconnectingTelegram}
                onClick={handleDisconnectTelegram}
                className="px-3 py-1.5 bg-white hover:bg-rose-50 text-gray-600 hover:text-rose-600 border border-gray-200 rounded-xl text-[11px] font-bold transition-colors flex items-center gap-1"
              >
                <Unlink className="w-3 h-3" />
                <span>{isDisconnectingTelegram ? 'در حال قطع...' : 'قطع اتصال'}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {!pendingTelegramUrl ? (
                <button
                  type="button"
                  disabled={isLinkingTelegram}
                  onClick={handleConnectTelegram}
                  className="w-full py-2.5 px-4 bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-xs font-bold rounded-xl shadow-xs transition-colors flex items-center justify-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {isLinkingTelegram ? 'در حال ساخت لینک...' : 'اتصال تلگرام برای دریافت اعلان فوری'}
                  </span>
                </button>
              ) : (
                <div className="p-3 bg-white rounded-xl border border-sky-200 space-y-2">
                  <p className="text-[11px] text-gray-700 leading-relaxed">
                    روی لینک زیر بزنید، وارد ربات شوید و دکمه <b>Start</b> را بزنید؛ سپس به این صفحه برگردید:
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={pendingTelegramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 py-2 px-3 bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-bold rounded-xl text-center transition-colors inline-flex items-center justify-center gap-1"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>باز کردن ربات تلگرام</span>
                    </a>
                    <button
                      type="button"
                      disabled={isCheckingTelegram}
                      onClick={handleCheckTelegramStatus}
                      className="py-2 px-3 bg-[#EBF5F1] hover:bg-[#dceee7] text-[#1E5647] text-[11px] font-bold rounded-xl transition-colors inline-flex items-center gap-1"
                    >
                      <RefreshCw className={`w-3 h-3 ${isCheckingTelegram ? 'animate-spin' : ''}`} />
                      <span>بررسی اتصال</span>
                    </button>
                  </div>
                </div>
              )}

              {telegramNotice && (
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 flex items-start gap-1.5 leading-relaxed">
                  <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                  <span>{telegramNotice}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Channel 2: Email Notifications */}
        <form
          onSubmit={handleSaveEmail}
          className="p-4 rounded-2xl bg-[#F9F8F6] border border-[#EADFD5] flex flex-col justify-between space-y-3"
        >
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-gray-800 flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-[#C25E38]" />
                <span>اعلان از طریق ایمیل</span>
              </span>
              {hasEmail && (
                <span className="text-[10px] font-bold text-[#1E5647] bg-[#EBF5F1] px-2 py-0.5 rounded-full border border-[#1E5647]/20">
                  ثبت‌شده
                </span>
              )}
            </div>
            <p className="text-[11px] text-gray-600 leading-relaxed">
              ایمیل شما برای دیگران نمایش داده نمی‌شود و فقط برای ارسال اطلاعیه‌های مهم حسابتان استفاده می‌شود.
            </p>
          </div>

          <div className="space-y-2">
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
                {emailStatus === 'saving'
                  ? 'در حال ذخیره...'
                  : emailInput.trim()
                  ? 'ذخیره ایمیل'
                  : 'پاک کردن'}
              </button>
            </div>

            {emailError && (
              <span className="text-[11px] text-rose-600 font-semibold block">{emailError}</span>
            )}
            {emailStatus === 'saved' && (
              <span className="text-[11px] text-[#1E5647] font-bold flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>تنظیمات ایمیل با موفقیت ذخیره شد.</span>
              </span>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
