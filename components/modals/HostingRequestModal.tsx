'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  X,
  Calendar,
  Users,
  Send,
  ShieldCheck,
  HeartHandshake,
  Compass,
  Home,
  MapPin,
  Phone,
  Lock,
  Bed,
  AlertCircle,
  PauseCircle,
} from 'lucide-react';
import { Profile, SleepingArrangement } from '@/types/database';
import { useAuth } from '@/lib/auth-context';
import {
  getAvatarUrl,
  toPersianDigits,
  getInteractionCapabilities,
  getSleepingArrangementLabel,
} from '@/lib/persian-utils';
import {
  compareJalaliStrings,
  formatJalaliString,
  getTodayJalali,
  parseJalaliString,
} from '@/lib/jalali';
import PersianDatePicker from '@/components/ui/PersianDatePicker';

interface HostingRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  host: Profile;
  mode?: 'request_stay' | 'offer_hosting';
}

const SLEEPING_OPTIONS: { value: SleepingArrangement; label: string }[] = [
  { value: 'private_with_bed', label: 'اتاق اختصاصی با تخت' },
  { value: 'private_without_bed', label: 'اتاق اختصاصی سنتی (تشک)' },
  { value: 'shared_space', label: 'فضای مشترک در پذیرایی' },
];

export default function HostingRequestModal({
  isOpen,
  onClose,
  host,
  mode = 'request_stay',
}: HostingRequestModalProps) {
  const router = useRouter();
  const { currentUser } = useAuth();
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [guestCount, setGuestCount] = useState(1);
  const [message, setMessage] = useState('');
  const [sleepingArrangement, setSleepingArrangement] = useState<SleepingArrangement>(
    currentUser?.sleeping_arrangement || 'private_with_bed'
  );
  const [hostPhone, setHostPhone] = useState(currentUser?.phone || '');
  const [hostAddress, setHostAddress] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setIsSuccess(false);
    setStartDate('');
    setEndDate('');
    setMessage('');

    if (mode === 'offer_hosting') {
      const hostMax = currentUser?.max_guests || 3;
      const desired = host.target_guests_count || 1;
      const initialCap = Math.min(Math.max(desired, 1), Math.min(hostMax, 3));
      setGuestCount(initialCap || 1);
      setSleepingArrangement(currentUser?.sleeping_arrangement || 'private_with_bed');
      setHostPhone(currentUser?.phone || '');
      setHostAddress('');
    } else {
      setGuestCount(1);
    }
  }, [
    isOpen,
    mode,
    host.id,
    host.target_guests_count,
    currentUser?.id,
    currentUser?.max_guests,
    currentUser?.sleeping_arrangement,
    currentUser?.phone,
  ]);

  if (!isOpen) return null;

  if (!currentUser) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
        <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl p-6 sm:p-8 text-right border border-[#EADFD5] space-y-4">
          <button
            onClick={onClose}
            className="absolute top-6 left-6 p-2 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
            aria-label="بستن"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
            <Users className="w-7 h-7" />
          </div>
          <h3 className="text-base font-bold text-gray-900 text-center">ورود به حساب کاربری</h3>
          <p className="text-xs text-gray-600 leading-relaxed text-center">
            برای ارسال درخواست میزبانی و ارتباط با کاربران، لطفاً ابتدا وارد حساب کاربری خود شوید یا ثبت‌نام کنید.
          </p>
          <button
            onClick={() => {
              onClose();
              router.push('/register');
            }}
            className="w-full py-3 bg-[#C25E38] hover:bg-[#A84E2D] text-white font-bold rounded-2xl text-xs transition-colors shadow"
          >
            ورود یا ثبت‌نام در هم‌بام
          </button>
        </div>
      </div>
    );
  }

  if (currentUser.verification_status !== 'approved') {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
        <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl p-6 sm:p-8 text-right border border-[#EADFD5] space-y-4">
          <button
            onClick={onClose}
            className="absolute top-6 left-6 p-2 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
            aria-label="بستن"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <h3 className="text-base font-bold text-gray-900 text-center">نیاز به تأیید احراز هویت</h3>
          <p className="text-xs text-gray-600 leading-relaxed text-center">
            {currentUser.verification_status === 'pending'
              ? 'مدارک هویتی شما ارسال شده و در حال بررسی توسط کارشناسان هم‌بام است. پس از تأیید نهایی، امکان ارسال درخواست برای شما فعال خواهد شد.'
              : 'جهت حفظ امنیت جامعه هم‌بام و اعتماد متقابل اعضا، تنها کاربرانی که مدارک هویتی آن‌ها تأیید شده است مجاز به ارسال درخواست یا پیشنهاد میزبانی هستند.'}
          </p>
          <button
            onClick={onClose}
            className="w-full py-3 bg-[#1E5647] hover:bg-[#163E33] text-white font-bold rounded-2xl text-xs transition-colors shadow"
          >
            متوجه شدم
          </button>
        </div>
      </div>
    );
  }

  const capabilities = getInteractionCapabilities(currentUser, host);
  const isSelf = capabilities.isSelf;
  const isOffering = mode === 'offer_hosting';
  const isTargetVerified = Boolean(
    host.is_identity_verified || host.verification_status === 'approved'
  );

  if (isSelf) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
        <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl p-6 sm:p-8 text-right border border-[#EADFD5] space-y-4">
          <button
            onClick={onClose}
            className="absolute top-6 left-6 p-2 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100"
            aria-label="بستن"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
            <Users className="w-7 h-7" />
          </div>
          <h3 className="text-base font-bold text-gray-900 text-center">ارسال درخواست به خود امکان‌پذیر نیست</h3>
          <p className="text-xs text-gray-600 leading-relaxed text-center">
            این حساب متعلق به شماست. اعضای هم‌بام به یکدیگر درخواست ارسال می‌کنند و امکان ارسال درخواست یا پیشنهاد به خود وجود ندارد.
          </p>
          <button
            onClick={onClose}
            className="w-full py-3 bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold rounded-2xl text-xs transition-colors"
          >
            متوجه شدم
          </button>
        </div>
      </div>
    );
  }

  if (currentUser.is_paused) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
        <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl p-6 sm:p-8 text-right border border-[#EADFD5] space-y-4">
          <button
            onClick={onClose}
            className="absolute top-6 left-6 p-2 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100"
            aria-label="بستن"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
            <PauseCircle className="w-7 h-7" />
          </div>
          <h3 className="text-base font-bold text-gray-900 text-center">حساب شما موقتاً غیرفعال است</h3>
          <p className="text-xs text-gray-600 leading-relaxed text-center">
            در حالت غیرفعال موقت، امکان ارسال درخواست اقامت یا پیشنهاد میزبانی وجود ندارد. برای ازسرگیری فعالیت کافی است از بخش پروفایل حساب خود را مجدداً فعال کنید.
          </p>
          <div className="flex flex-col gap-2">
            <Link
              href="/profile"
              onClick={onClose}
              className="w-full py-3 bg-[#1E5647] hover:bg-[#163E33] text-white font-bold rounded-2xl text-xs text-center transition-colors shadow"
            >
              مدیریت و فعال‌سازی در پروفایل
            </Link>
            <button
              onClick={onClose}
              className="w-full py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-2xl text-xs transition-colors"
            >
              بستن
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isModeBlocked =
    (isOffering && !capabilities.canOfferHosting) ||
    (!isOffering && !capabilities.canRequestStay);

  if (isModeBlocked) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
        <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl p-6 sm:p-8 text-right border border-[#EADFD5] space-y-4">
          <button
            onClick={onClose}
            className="absolute top-6 left-6 p-2 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100"
            aria-label="بستن"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
            <AlertCircle className="w-7 h-7" />
          </div>
          <h3 className="text-base font-bold text-gray-900 text-center">امکان ارسال این درخواست وجود ندارد</h3>
          <p className="text-xs text-gray-600 leading-relaxed text-center">
            {capabilities.incompatibleReason ||
              (isOffering
                ? `با توجه به نقش ثبت‌نامی شما یا ${host.full_name}، ارسال پیشنهاد میزبانی برای این پروفایل فعال نیست.`
                : `با توجه به نقش ثبت‌نامی شما یا ${host.full_name}، ارسال درخواست اقامت برای این پروفایل فعال نیست.`)}
          </p>
          <button
            onClick={onClose}
            className="w-full py-3 bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold rounded-2xl text-xs transition-colors"
          >
            متوجه شدم
          </button>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || currentUser.verification_status !== 'approved') {
      alert('ارسال درخواست فقط برای کاربران با هویت تاییدشده امکان‌پذیر است.');
      return;
    }

    if (!parseJalaliString(startDate) || !parseJalaliString(endDate)) {
      alert('لطفاً تاریخ شروع و پایان را از تقویم انتخاب فرمایید.');
      return;
    }

    if (compareJalaliStrings(endDate, startDate) < 0) {
      alert('تاریخ پایان نمی‌تواند قبل از تاریخ شروع باشد.');
      return;
    }

    if (isOffering && (!hostPhone.trim() || !hostAddress.trim())) {
      alert('لطفاً شماره تماس مستقیم و نشانی دقیق خانه خود را برای اشتراک‌گذاری پس از پذیرش مسافر وارد نمایید.');
      return;
    }

    setIsSending(true);

    try {
      const payload: Record<string, any> = {
        sender_id: currentUser.id,
        sender_name: currentUser.full_name || 'کاربر هم‌بام',
        sender_avatar: getAvatarUrl(currentUser.avatar_url),
        sender_city: currentUser.city || 'تهران',
        receiver_id: host.id,
        receiver_name: host.full_name,
        receiver_avatar: getAvatarUrl(host.avatar_url),
        receiver_city: host.city,
        start_date: startDate,
        end_date: endDate,
        guest_count: guestCount,
        message,
        status: 'pending',
        request_type: isOffering ? 'host_invitation' : 'stay_request',
        created_at: new Date().toISOString(),
      };

      if (isOffering) {
        payload.exact_address_unlocked = JSON.stringify({
          address: hostAddress.trim(),
          phone: hostPhone.trim(),
          sleeping_arrangement: sleepingArrangement,
          hosting_city: currentUser.city || 'ایران',
        });
      }

      const res = await fetch('/api/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'خطا در ثبت درخواست');
      }

      setIsSuccess(true);
      setTimeout(() => {
        setIsSuccess(false);
        onClose();
        router.push('/requests');
      }, 1200);
    } catch (err: any) {
      console.error('Error submitting request to API:', err);
      alert(err.message || 'خطا در ثبت و ارسال درخواست. لطفاً مجدداً بررسی فرمایید.');
    } finally {
      setIsSending(false);
    }
  };

  const targetIsTravelerOnly = host.role === 'traveler' || host.can_host === false;
  const hostHouseRules = currentUser.house_rules || [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl p-5 sm:p-8 text-right border border-[#EADFD5] max-h-[92vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="absolute top-4 left-4 sm:top-6 sm:left-6 p-2 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors z-10"
          aria-label="بستن"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-start sm:items-center gap-3 pl-10 mb-5 pb-4 border-b border-gray-100">
          <img
            src={getAvatarUrl(host.avatar_url)}
            alt={host.full_name}
            className="w-11 h-11 sm:w-12 sm:h-12 rounded-full object-cover ring-2 ring-[#C25E38]/20 bg-[#F4EFEA] shrink-0"
          />
          <div className="min-w-0 flex-1">
            <h3 className="text-base sm:text-lg font-bold text-[#1F2937] leading-snug">
              {isOffering
                ? `پیشنهاد میزبانی به ${host.full_name} (دعوت به خانه شما)`
                : `درخواست میزبانی و ارتباط با ${host.full_name}`}
            </h3>
            <p className="text-xs text-[#6B7280] mt-0.5 leading-relaxed">
              {isOffering
                ? targetIsTravelerOnly
                  ? `این کاربر قصد سفر دارد و به دنبال میزبان است · پاسخ‌دهی ${toPersianDigits(host.response_rate_percent)}٪`
                  : `آماده میزبانی متقابل و علاقه‌مند به سفر · ساکن ${host.city} · پاسخ‌دهی ${toPersianDigits(host.response_rate_percent)}٪`
                : `میزبان در ${host.city} · ${getSleepingArrangementLabel(host.sleeping_arrangement)} · پاسخ‌دهی ${toPersianDigits(host.response_rate_percent)}٪`}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Traveler Summary Banner in offer_hosting mode */}
          {isOffering && (
            <div className="p-3.5 rounded-2xl bg-sky-50/80 border border-sky-100 text-xs text-sky-950 space-y-2">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="font-bold text-sky-900 flex items-center gap-1.5">
                  <Compass className="w-4 h-4 text-sky-600" />
                  <span>خلاصه برنامه سفر {host.full_name.split(' ')[0]}</span>
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-white text-[#1E5647] border border-[#1E5647]/20 text-[11px] font-bold flex items-center gap-1">
                  <Home className="w-3 h-3" />
                  <span>میزبانی در شهر {currentUser.city || 'ایران'}</span>
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                <div className="bg-white/80 px-2.5 py-1.5 rounded-xl border border-sky-100">
                  <span className="text-gray-500 block">مقصد موردنظر:</span>
                  <span className="font-bold text-gray-800">{host.target_destination || 'توافقی'}</span>
                </div>
                <div className="bg-white/80 px-2.5 py-1.5 rounded-xl border border-sky-100">
                  <span className="text-gray-500 block">بازه زمانی مسافر:</span>
                  <span className="font-bold text-gray-800">{host.target_travel_dates || 'منعطف'}</span>
                </div>
                <div className="bg-white/80 px-2.5 py-1.5 rounded-xl border border-sky-100">
                  <span className="text-gray-500 block">تعداد همراهان مسافر:</span>
                  <span className="font-bold text-gray-800">
                    {toPersianDigits(host.target_guests_count || 1)} نفر
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Dates Selection */}
          {(() => {
            const todayStr = formatJalaliString(getTodayJalali(), true);
            return (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#C25E38]" />
                    <span>{isOffering ? 'تاریخ پیشنهادی شروع میزبانی' : 'تاریخ ورود'}</span>
                  </label>
                  <PersianDatePicker
                    value={startDate}
                    onChange={(newStart) => {
                      setStartDate(newStart);
                      if (newStart && endDate && compareJalaliStrings(endDate, newStart) < 0) {
                        setEndDate('');
                      }
                    }}
                    minDate={todayStr}
                    placeholder="انتخاب تاریخ شروع"
                    align="right"
                    accent={isOffering ? 'forest' : 'terracotta'}
                    ariaLabel={isOffering ? 'تاریخ پیشنهادی شروع میزبانی' : 'تاریخ ورود'}
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#C25E38]" />
                    <span>{isOffering ? 'تاریخ پیشنهادی پایان میزبانی' : 'تاریخ خروج'}</span>
                  </label>
                  <PersianDatePicker
                    value={endDate}
                    onChange={setEndDate}
                    minDate={startDate || todayStr}
                    initialViewDate={startDate || todayStr}
                    placeholder="انتخاب تاریخ پایان"
                    align="left"
                    accent={isOffering ? 'forest' : 'terracotta'}
                    ariaLabel={isOffering ? 'تاریخ پیشنهادی پایان میزبانی' : 'تاریخ خروج'}
                    required
                  />
                </div>
              </div>
            );
          })()}

          {/* Capacity (for Host Offering) OR Guest Count (for Stay Request) */}
          {isOffering ? (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5 flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-[#1E5647]" />
                  <span>ظرفیت قابل پذیرش در خانه شما (نفر)</span>
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { count: 1, label: 'امکان پذیرش ۱ نفر' },
                    { count: 2, label: 'امکان پذیرش ۲ نفر' },
                    { count: 3, label: 'امکان پذیرش ۳ نفر یا بیشتر' },
                  ].map((opt) => (
                    <button
                      key={opt.count}
                      type="button"
                      onClick={() => setGuestCount(opt.count)}
                      className={`py-2 px-2.5 text-[11px] sm:text-xs rounded-xl font-medium border transition-colors ${
                        guestCount === opt.count
                          ? 'border-[#1E5647] bg-[#EBF5F1] text-[#1E5647] font-bold'
                          : 'border-gray-200 text-gray-600 hover:border-gray-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5 flex items-center gap-1">
                  <Bed className="w-3.5 h-3.5 text-[#1E5647]" />
                  <span>شرایط فضای استراحت در خانه شما</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {SLEEPING_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setSleepingArrangement(opt.value)}
                      className={`py-2 px-2.5 text-[11px] rounded-xl font-medium border transition-colors ${
                        sleepingArrangement === opt.value
                          ? 'border-[#1E5647] bg-[#EBF5F1] text-[#1E5647] font-bold'
                          : 'border-gray-200 text-gray-600 hover:border-gray-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {hostHouseRules.length > 0 && (
                <div className="p-3 rounded-xl bg-[#FAF7F4] border border-[#EADFD5] text-[11px] text-gray-700 space-y-1">
                  <span className="font-bold text-gray-800 block">قوانین و شرایط خانه شما (درج‌شده در پروفایل):</span>
                  <ul className="list-disc list-inside space-y-0.5 text-gray-600">
                    {hostHouseRules.slice(0, 3).map((rule, idx) => (
                      <li key={idx}>{rule}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1 flex items-center justify-between">
                <span className="flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-[#C25E38]" />
                  <span>تعداد مهمانان</span>
                </span>
                {host.max_guests && (
                  <span className="text-[10px] text-gray-500 font-normal">
                    ظرفیت میزبان: تا {toPersianDigits(host.max_guests)} نفر
                  </span>
                )}
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setGuestCount(1)}
                  className={`py-2 px-3 text-xs rounded-xl font-medium border transition-colors ${
                    guestCount === 1
                      ? 'border-[#C25E38] bg-[#FBF4F0] text-[#C25E38]'
                      : 'border-gray-200 text-gray-600'
                  }`}
                >
                  ۱ نفر (تنها سفر می‌کنم)
                </button>
                <button
                  type="button"
                  onClick={() => setGuestCount(2)}
                  className={`py-2 px-3 text-xs rounded-xl font-medium border transition-colors ${
                    guestCount === 2
                      ? 'border-[#C25E38] bg-[#FBF4F0] text-[#C25E38]'
                      : 'border-gray-200 text-gray-600'
                  }`}
                >
                  ۲ نفر (همراه با همسفر)
                </button>
              </div>
            </div>
          )}

          {/* Method 1: Confidential Host Phone & Exact Address when Offering Hosting */}
          {isOffering && (
            <div className="p-4 rounded-2xl bg-[#EBF5F1]/70 border border-[#1E5647]/25 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#1E5647]">
                <Lock className="w-4 h-4 shrink-0" />
                <span>اطلاعات تماس و نشانی دقیق خانه (محرمانه تا زمان پذیرش مسافر)</span>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1 flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-[#1E5647]" />
                  <span>شماره تماس مستقیم شما (میزبان)</span>
                </label>
                <input
                  type="text"
                  value={hostPhone}
                  onChange={(e) => setHostPhone(e.target.value)}
                  placeholder="مثال: ۰۹۱۲۳۴۵۶۷۸۹"
                  dir="ltr"
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#1E5647] focus:border-transparent outline-none text-right font-medium"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-700 mb-1 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#1E5647]" />
                  <span>نشانی دقیق خانه شما در شهر {currentUser.city || 'ایران'}</span>
                </label>
                <textarea
                  rows={2}
                  value={hostAddress}
                  onChange={(e) => setHostAddress(e.target.value)}
                  placeholder="نشانی دقیق، محله، کوچه، پلاک و راهنمای دسترسی..."
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#1E5647] focus:border-transparent outline-none leading-relaxed"
                  required
                />
              </div>
            </div>
          )}

          {/* Message Area */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1 flex items-center justify-between">
              <span>{isOffering ? 'پیام دعوت و معرفی شرایط اقامت در خانه شما' : 'از سفرت بگو و معرفی کن'}</span>
              <span className="text-[10px] text-gray-400 font-normal">شروع یک دوستی تازه</span>
            </label>
            <textarea
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={
                isOffering
                  ? `سلام ${host.full_name.split(' ')[0]} عزیز! دیدم قصد سفر داری، خوشحال می‌شم در خانه‌ام میزبان شما باشم و با هم گپ بزنیم...`
                  : `سلام ${host.full_name.split(' ')[0]} عزیز! من برای سفر و آشنایی با شهر زیبای شما می‌آیم و خوشحال می‌شم مهمان شما باشم...`
              }
              className="w-full p-3 text-xs sm:text-sm border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#C25E38] focus:border-transparent outline-none leading-relaxed"
              required
            />
          </div>

          {/* Privacy Note */}
          <div className="p-3 rounded-xl bg-[#F9F8F6] border border-[#EADFD5] text-[11px] text-gray-600 flex items-start gap-2 leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-[#1E5647] shrink-0 mt-0.5" />
            <span>
              {isOffering
                ? 'جهت حفظ حریم خصوصی اعضا، نشانی دقیق خانه و شماره تماس شما تا پیش از پذیرش دعوت توسط مهمان مخفی می‌ماند و تنها پس از تایید نهایی برای او بازگشایی می‌شود.'
                : 'جهت حفظ حریم خصوصی اعضا، نشانی دقیق خانه و شماره تماس پس از تایید دوطرفه میزبان و مهمان در دسترس قرار خواهد گرفت.'}
            </span>
          </div>

          {/* Unverified Target User Notice */}
          {!isTargetVerified && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-950 flex items-start gap-2.5 leading-relaxed">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <span className="font-bold text-amber-900 block">
                  کاربر مقابل هنوز احراز هویت نشده است
                </span>
                <span>
                  درخواست شما ارسال می‌شود و {host.full_name} پس از احراز هویت می‌تواند درخواستتان را تأیید یا رد کند.
                </span>
              </div>
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isSending}
            className={`w-full py-3.5 text-white font-semibold rounded-2xl shadow transition-all flex items-center justify-center gap-2 disabled:opacity-50 ${
              isOffering ? 'bg-[#1E5647] hover:bg-[#164236]' : 'bg-[#C25E38] hover:bg-[#A84E2D]'
            }`}
          >
            {isSending ? (
              <span className="text-xs">در حال ارسال پیام...</span>
            ) : (
              <>
                <Send className="w-4 h-4" />
                <span>{isOffering ? 'ارسال پیشنهاد و دعوت به میزبانی' : 'ارسال درخواست میزبانی'}</span>
              </>
            )}
          </button>
        </form>

        {isSuccess && (
          <div className="absolute inset-0 bg-white/95 flex flex-col items-center justify-center p-6 text-center animate-fade-in">
            <div className="w-16 h-16 rounded-full bg-[#1E5647] text-white flex items-center justify-center mb-4">
              <HeartHandshake className="w-8 h-8" />
            </div>
            <h4 className="text-xl font-bold text-gray-800">
              {isOffering ? 'پیشنهاد میزبانی شما با موفقیت ارسال شد!' : 'درخواست شما با موفقیت ارسال شد!'}
            </h4>
            <p className="text-xs sm:text-sm text-gray-600 mt-2 max-w-sm leading-relaxed">
              {!isTargetVerified
                ? `کاربر مقابل (${host.full_name}) هنوز احراز هویت نشده است؛ درخواست شما ثبت و ارسال شد و ایشان پس از احراز هویت می‌تواند درخواستتان را تأیید یا رد کند.`
                : isOffering
                ? 'پیام شما به عنوان دعوت به اقامت در صندوق درخواست‌ها ثبت گردید.'
                : 'در حال انتقال به صندوق درخواست‌ها برای پیگیری پاسخ میزبان...'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

