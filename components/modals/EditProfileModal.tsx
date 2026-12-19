'use client';

import React, { useState, useEffect, useRef } from 'react';
import { X, User, Heart, Globe, Compass, Check, Plus, MapPin, Briefcase, Camera, Trash2, Mail } from 'lucide-react';
import { UserProfile } from '@/types/database';
import { useAuth } from '@/lib/auth-context';
import { parsePersianNumber, DEFAULT_AVATAR, getAvatarUrl } from '@/lib/persian-utils';
import { readImageFileAsDataUrl } from '@/lib/image-utils';
import AvatarCropModal from '@/components/modals/AvatarCropModal';

interface EditProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const PRESET_INTERESTS = [
  'سفر و ماجراجویی',
  'عکاسی',
  'طبیعت‌گردی',
  'کوهنوردی',
  'کتاب و ادبیات',
  'موسیقی',
  'کافه‌گردی',
  'آشپزی و خوراک',
  'تاریخ و معماری',
  'کمپینگ',
  'هنر و سینما',
  'زبان‌آموزی',
  'ورزش و دوچرخه‌سواری',
];

const PRESET_LANGUAGES = [
  'فارسی (مادری)',
  'انگلیسی',
  'ترکی',
  'کردی',
  'عربی',
  'فرانسوی',
  'آلمانی',
];

const PRESET_DESTINATIONS = [
  'گیلان و مازندران',
  'شیراز',
  'اصفهان',
  'جزیره هرمز و قشم',
  'یزد',
  'کردستان و اورامان',
  'کویر مصر و لوت',
  'تبریز و جلفا',
  'بوشهر و چابهار',
];

export default function EditProfileModal({ isOpen, onClose }: EditProfileModalProps) {
  const { currentUser, updateUserProfile } = useAuth();
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const [avatarUrl, setAvatarUrl] = useState('');
  const [cropImageSrc, setCropImageSrc] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [isProcessingAvatar, setIsProcessingAvatar] = useState(false);
  const [fullName, setFullName] = useState('');
  const [age, setAge] = useState('');
  const [city, setCity] = useState('');
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [jobEducation, setJobEducation] = useState('');
  const [bioHeadline, setBioHeadline] = useState('');
  const [aboutMe, setAboutMe] = useState('');
  const [interests, setInterests] = useState<string[]>([]);
  const [customInterest, setCustomInterest] = useState('');
  const [languages, setLanguages] = useState<string[]>([]);
  const [customLanguage, setCustomLanguage] = useState('');
  const [destinations, setDestinations] = useState<string[]>([]);
  const [customDestination, setCustomDestination] = useState('');
  const [targetDestination, setTargetDestination] = useState('');
  const [targetDates, setTargetDates] = useState('');
  const [targetGuestsCount, setTargetGuestsCount] = useState('1');
  const [isSaved, setIsSaved] = useState(false);

  useEffect(() => {
    if (currentUser) {
      setAvatarUrl(currentUser.avatar_url || DEFAULT_AVATAR);
      setAvatarError(null);
      setFullName(currentUser.full_name || '');
      setAge(currentUser.age !== undefined && currentUser.age !== null ? currentUser.age.toString() : '');
      setCity(currentUser.city || '');
      setEmail(currentUser.email || '');
      setEmailError(null);
      setJobEducation(currentUser.job_education || '');
      setBioHeadline(currentUser.bio_headline || '');
      setAboutMe(currentUser.about_me || '');
      setInterests(currentUser.interests || ['سفر و ماجراجویی', 'عکاسی']);
      setLanguages(currentUser.languages || ['فارسی (مادری)']);
      setDestinations(currentUser.favorite_destinations || []);
      setTargetDestination(currentUser.target_destination || '');
      setTargetDates(currentUser.target_travel_dates || '');
      setTargetGuestsCount(currentUser.target_guests_count ? currentUser.target_guests_count.toString() : '1');
    }
  }, [currentUser, isOpen]);

  if (!isOpen || !currentUser) return null;

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarError(null);
    setIsProcessingAvatar(true);
    try {
      const rawDataUrl = await readImageFileAsDataUrl(file);
      setCropImageSrc(rawDataUrl);
    } catch (err: any) {
      setAvatarError(err?.message || 'خطا در انتخاب تصویر پروفایل.');
    } finally {
      setIsProcessingAvatar(false);
      e.target.value = '';
    }
  };

  const toggleInterest = (tag: string) => {
    setInterests((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const addCustomInterest = () => {
    const val = customInterest.trim();
    if (val && !interests.includes(val)) {
      setInterests((prev) => [...prev, val]);
      setCustomInterest('');
    }
  };

  const toggleLanguage = (lang: string) => {
    setLanguages((prev) =>
      prev.includes(lang) ? prev.filter((l) => l !== lang) : [...prev, lang]
    );
  };

  const addCustomLanguage = () => {
    const val = customLanguage.trim();
    if (val && !languages.includes(val)) {
      setLanguages((prev) => [...prev, val]);
      setCustomLanguage('');
    }
  };

  const toggleDestination = (dest: string) => {
    setDestinations((prev) =>
      prev.includes(dest) ? prev.filter((d) => d !== dest) : [...prev, dest]
    );
  };

  const addCustomDestination = () => {
    const val = customDestination.trim();
    if (val && !destinations.includes(val)) {
      setDestinations((prev) => [...prev, val]);
      setCustomDestination('');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (
      cleanEmail &&
      (cleanEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail))
    ) {
      setEmailError('فرمت ایمیل وارد شده معتبر نیست (مثال: name@gmail.com).');
      return;
    }
    setEmailError(null);

    const parsedAge = parsePersianNumber(age);
    const parsedGuests = parsePersianNumber(targetGuestsCount);

    await updateUserProfile({
      avatar_url: avatarUrl || DEFAULT_AVATAR,
      full_name: fullName.trim() || currentUser.full_name,
      age: parsedAge,
      city: city.trim() || currentUser.city,
      email: cleanEmail,
      job_education: jobEducation.trim() || undefined,
      bio_headline: bioHeadline.trim() || undefined,
      about_me: aboutMe.trim() || undefined,
      interests: interests.length > 0 ? interests : undefined,
      languages: languages.length > 0 ? languages : undefined,
      favorite_destinations: destinations.length > 0 ? destinations : undefined,
      target_destination: targetDestination.trim() || undefined,
      target_travel_dates: targetDates.trim() || undefined,
      target_guests_count: parsedGuests || 1,
    });

    setIsSaved(true);
    setTimeout(() => {
      setIsSaved(false);
      onClose();
    }, 600);
  };

  const isCustomAvatar = Boolean(avatarUrl && getAvatarUrl(avatarUrl) !== DEFAULT_AVATAR);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-2xl max-h-[90vh] bg-white rounded-3xl shadow-2xl overflow-hidden border border-[#EADFD5] flex flex-col text-right">
        {/* Header */}
        <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-white shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-2xl bg-[#FBF4F0] text-[#C25E38] flex items-center justify-center">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-gray-900">ویرایش مشخصات پروفایل</h2>
              <p className="text-xs text-gray-500">عکس پروفایل، مشخصات فردی، سن، علاقه‌مندی‌ها و زبان‌ها را بروزرسانی کنید</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSave} className="p-6 overflow-y-auto space-y-6 flex-1">
          {/* Section: Avatar Picker */}
          <div className="flex flex-col sm:flex-row items-center gap-4 bg-[#FBF4F0]/70 p-4 rounded-2xl border border-[#C25E38]/15">
            <input
              type="file"
              ref={avatarInputRef}
              accept="image/*"
              aria-label="آپلود عکس پروفایل در مودال ویرایش"
              className="hidden"
              onChange={handleAvatarFileChange}
            />

            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              className="relative w-20 h-20 rounded-2xl bg-[#FAF7F4] border-2 border-dashed border-[#C25E38]/40 flex items-center justify-center shadow-xs hover:border-[#C25E38] transition-all overflow-hidden shrink-0 group"
              title="انتخاب یا تغییر عکس پروفایل"
            >
              <img
                src={getAvatarUrl(avatarUrl)}
                alt={currentUser.full_name}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-black/35 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                <Camera className="w-5 h-5 text-white drop-shadow" />
              </div>
            </button>

            <div className="flex-1 text-center sm:text-right space-y-2">
              <div className="space-y-1">
                <span className="text-xs font-bold text-gray-800 block">عکس پروفایل شما</span>
                <p className="text-[11px] text-gray-500 leading-relaxed">
                  داشتن عکس واقعی باعث اعتماد بیشتر میزبانان و مسافران هم‌بام به پروفایل شما می‌شود.
                </p>
                <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-2.5 py-1.5 font-semibold leading-relaxed">
                  لطفاً تصویر انتخابی با رعایت شئونات اسلامی (پوشش مناسب و داشتن روسری برای بانوان) باشد.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <button
                  type="button"
                  disabled={isProcessingAvatar}
                  onClick={() => avatarInputRef.current?.click()}
                  className="px-3.5 py-1.5 bg-[#C25E38] hover:bg-[#A84E2D] disabled:opacity-60 text-white text-xs font-bold rounded-xl transition-colors inline-flex items-center gap-1.5 shadow-xs"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>
                    {isProcessingAvatar
                      ? 'در حال آماده‌سازی...'
                      : isCustomAvatar
                      ? 'تغییر عکس پروفایل'
                      : 'انتخاب عکس پروفایل'}
                  </span>
                </button>
                {isCustomAvatar && (
                  <button
                    type="button"
                    onClick={() => {
                      setAvatarUrl(DEFAULT_AVATAR);
                      setAvatarError(null);
                    }}
                    className="px-3 py-1.5 bg-white hover:bg-rose-50 text-gray-600 hover:text-rose-600 border border-gray-200 text-xs font-bold rounded-xl transition-colors inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>حذف عکس</span>
                  </button>
                )}
              </div>
              {avatarError && (
                <span className="text-[11px] text-red-600 font-semibold block">{avatarError}</span>
              )}
            </div>
          </div>

          {/* Section: Basic info */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-gray-500 pb-1 border-b border-gray-100 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-[#C25E38]" />
              <span>مشخصات فردی و هویتی</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  نام و نام خانوادگی
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs bg-[#F9F8F6] border border-gray-200 rounded-xl outline-none focus:border-[#C25E38]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  سن شما (عدد به فارسی یا انگلیسی)
                </label>
                <input
                  type="text"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="مثال: ۲۸"
                  className="w-full px-3.5 py-2.5 text-xs bg-[#F9F8F6] border border-gray-200 rounded-xl outline-none focus:border-[#C25E38]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  شهر سکونت فعلی
                </label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs bg-[#F9F8F6] border border-gray-200 rounded-xl outline-none focus:border-[#C25E38]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  شغل یا تحصیلات
                </label>
                <input
                  type="text"
                  value={jobEducation}
                  onChange={(e) => setJobEducation(e.target.value)}
                  placeholder="مثال: مهندس نرم‌افزار، عکاس..."
                  className="w-full px-3.5 py-2.5 text-xs bg-[#F9F8F6] border border-gray-200 rounded-xl outline-none focus:border-[#C25E38]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-gray-700 mb-1 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[#C25E38]" />
                  <span>ایمیل (اختیاری - جهت دریافت اطلاع‌رسانی‌ها)</span>
                </label>
                <input
                  type="email"
                  dir="ltr"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (emailError) setEmailError(null);
                  }}
                  placeholder="name@gmail.com"
                  className={`w-full px-3.5 py-2.5 text-xs font-mono bg-[#F9F8F6] border rounded-xl outline-none transition-colors ${
                    emailError
                      ? 'border-red-400 focus:border-red-500 bg-red-50/40'
                      : 'border-gray-200 focus:border-[#C25E38]'
                  }`}
                />
                {emailError && (
                  <span className="text-[11px] text-red-600 font-semibold mt-1 block">{emailError}</span>
                )}
              </div>
            </div>
          </div>

          {/* Section: Bio */}
          <div className="space-y-4 pt-2">
            <h3 className="text-xs font-bold text-gray-500 pb-1 border-b border-gray-100 flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5 text-[#C25E38]" />
              <span>معرفی و بیوگرافی</span>
            </h3>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                تیتر کوتاه بیوگرافی (یک جمله معرفی جذاب)
              </label>
              <input
                type="text"
                value={bioHeadline}
                onChange={(e) => setBioHeadline(e.target.value)}
                placeholder="مثال: عاشق عکاسی از بناهای تاریخی و پیاده‌روی در طبیعت"
                className="w-full px-3.5 py-2.5 text-xs bg-[#F9F8F6] border border-gray-200 rounded-xl outline-none focus:border-[#C25E38]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                درباره من (توضیحات مفصل‌تر)
              </label>
              <textarea
                rows={3}
                value={aboutMe}
                onChange={(e) => setAboutMe(e.target.value)}
                placeholder="چند خط درباره سبک زندگی، تجربیات سفر یا میزبانی..."
                className="w-full p-3.5 text-xs bg-[#F9F8F6] border border-gray-200 rounded-2xl outline-none focus:border-[#C25E38] leading-relaxed"
              />
            </div>
          </div>

          {/* Section: Traveler Specific Fields */}
          {(currentUser.role === 'traveler' || currentUser.can_host === false) && (
            <div className="space-y-4 pt-2">
              <h3 className="text-xs font-bold text-sky-700 pb-1 border-b border-sky-100 flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-sky-600" />
                <span>برنامه سفر و مقصد مدنظر (ویژه مسافران)</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    شهر مقصد سفر
                  </label>
                  <input
                    type="text"
                    value={targetDestination}
                    onChange={(e) => setTargetDestination(e.target.value)}
                    placeholder="مثال: شیراز، اصفهان، چابهار..."
                    className="w-full px-3.5 py-2.5 text-xs bg-[#F9F8F6] border border-gray-200 rounded-xl outline-none focus:border-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    بازه زمانی مدنظر
                  </label>
                  <input
                    type="text"
                    value={targetDates}
                    onChange={(e) => setTargetDates(e.target.value)}
                    placeholder="مثال: نیمه اول اردیبهشت"
                    className="w-full px-3.5 py-2.5 text-xs bg-[#F9F8F6] border border-gray-200 rounded-xl outline-none focus:border-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    تعداد نفرات همراه
                  </label>
                  <select
                    value={targetGuestsCount}
                    onChange={(e) => setTargetGuestsCount(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs bg-[#F9F8F6] border border-gray-200 rounded-xl outline-none font-bold text-gray-800"
                  >
                    <option value="1">۱ نفر (تنها سفر می‌کنم)</option>
                    <option value="2">۲ نفر (همراه با ۱ همسفر)</option>
                    <option value="3">۳ نفر (گروه یا خانواده)</option>
                    <option value="4">۴ نفر یا بیشتر</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Section: Interests */}
          <div className="space-y-2 pt-2">
            <div className="flex items-center justify-between pb-1 border-b border-gray-100">
              <h3 className="text-xs font-bold text-gray-700 flex items-center gap-1.5">
                <Heart className="w-3.5 h-3.5 text-[#C25E38]" />
                <span>علاقه‌مندی‌ها</span>
              </h3>
              <span className="text-[11px] text-gray-400">{interests.length} انتخاب شده</span>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              {PRESET_INTERESTS.map((tag) => {
                const isSelected = interests.includes(tag);
                return (
                  <button
                    type="button"
                    key={tag}
                    onClick={() => toggleInterest(tag)}
                    className={`px-2.5 py-1 rounded-xl text-xs font-semibold transition-all ${
                      isSelected
                        ? 'bg-[#C25E38] text-white shadow-sm'
                        : 'bg-[#F9F8F6] text-gray-700 border border-gray-200'
                    }`}
                  >
                    {isSelected ? '✓ ' : '+ '}
                    {tag}
                  </button>
                );
              })}
              {interests
                .filter((t) => !PRESET_INTERESTS.includes(t))
                .map((tag) => (
                  <button
                    type="button"
                    key={tag}
                    onClick={() => toggleInterest(tag)}
                    className="px-2.5 py-1 rounded-xl text-xs font-semibold bg-[#C25E38] text-white shadow-sm flex items-center gap-1"
                  >
                    <span>✓ {tag}</span>
                    <span className="text-[10px] opacity-75">×</span>
                  </button>
                ))}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="text"
                value={customInterest}
                onChange={(e) => setCustomInterest(e.target.value)}
                placeholder="افزودن علاقه‌مندی جدید..."
                className="flex-1 px-3 py-1.5 text-xs bg-[#F9F8F6] border border-gray-200 rounded-xl outline-none"
              />
              <button
                type="button"
                onClick={addCustomInterest}
                className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-xl"
              >
                + افزودن
              </button>
            </div>
          </div>

          {/* Section: Languages */}
          <div className="space-y-2 pt-2">
            <div className="flex items-center justify-between pb-1 border-b border-gray-100">
              <h3 className="text-xs font-bold text-gray-700 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-[#1E5647]" />
                <span>زبان‌ها</span>
              </h3>
              <span className="text-[11px] text-gray-400">{languages.length} زبان</span>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              {PRESET_LANGUAGES.map((lang) => {
                const isSelected = languages.includes(lang);
                return (
                  <button
                    type="button"
                    key={lang}
                    onClick={() => toggleLanguage(lang)}
                    className={`px-2.5 py-1 rounded-xl text-xs font-semibold transition-all ${
                      isSelected
                        ? 'bg-[#1E5647] text-white shadow-sm'
                        : 'bg-[#F9F8F6] text-gray-700 border border-gray-200'
                    }`}
                  >
                    {isSelected ? '✓ ' : '+ '}
                    {lang}
                  </button>
                );
              })}
              {languages
                .filter((l) => !PRESET_LANGUAGES.includes(l))
                .map((lang) => (
                  <button
                    type="button"
                    key={lang}
                    onClick={() => toggleLanguage(lang)}
                    className="px-2.5 py-1 rounded-xl text-xs font-semibold bg-[#1E5647] text-white shadow-sm flex items-center gap-1"
                  >
                    <span>✓ {lang}</span>
                    <span className="text-[10px] opacity-75">×</span>
                  </button>
                ))}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="text"
                value={customLanguage}
                onChange={(e) => setCustomLanguage(e.target.value)}
                placeholder="افزودن زبان جدید..."
                className="flex-1 px-3 py-1.5 text-xs bg-[#F9F8F6] border border-gray-200 rounded-xl outline-none"
              />
              <button
                type="button"
                onClick={addCustomLanguage}
                className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-xl"
              >
                + افزودن
              </button>
            </div>
          </div>

          {/* Section: Favorite Destinations */}
          <div className="space-y-2 pt-2">
            <div className="flex items-center justify-between pb-1 border-b border-gray-100">
              <h3 className="text-xs font-bold text-gray-700 flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-[#C25E38]" />
                <span>مقصدهای محبوب من برای سفر</span>
              </h3>
              <span className="text-[11px] text-gray-400">{destinations.length} مقصد</span>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              {PRESET_DESTINATIONS.map((dest) => {
                const isSelected = destinations.includes(dest);
                return (
                  <button
                    type="button"
                    key={dest}
                    onClick={() => toggleDestination(dest)}
                    className={`px-2.5 py-1 rounded-xl text-xs font-semibold transition-all ${
                      isSelected
                        ? 'bg-[#C25E38] text-white shadow-sm'
                        : 'bg-[#F9F8F6] text-gray-700 border border-gray-200'
                    }`}
                  >
                    {isSelected ? '✓ ' : '+ '}
                    {dest}
                  </button>
                );
              })}
              {destinations
                .filter((d) => !PRESET_DESTINATIONS.includes(d))
                .map((dest) => (
                  <button
                    type="button"
                    key={dest}
                    onClick={() => toggleDestination(dest)}
                    className="px-2.5 py-1 rounded-xl text-xs font-semibold bg-[#C25E38] text-white shadow-sm flex items-center gap-1"
                  >
                    <span>✓ {dest}</span>
                    <span className="text-[10px] opacity-75">×</span>
                  </button>
                ))}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="text"
                value={customDestination}
                onChange={(e) => setCustomDestination(e.target.value)}
                placeholder="افزودن مقصد دیگر..."
                className="flex-1 px-3 py-1.5 text-xs bg-[#F9F8F6] border border-gray-200 rounded-xl outline-none"
              />
              <button
                type="button"
                onClick={addCustomDestination}
                className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-xl"
              >
                + افزودن
              </button>
            </div>
          </div>

          {/* Submit Actions */}
          <div className="pt-4 border-t border-gray-100 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 text-xs font-bold text-gray-600 hover:bg-gray-100 rounded-xl transition-colors"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 bg-[#C25E38] hover:bg-[#A84E2D] text-white text-xs font-bold rounded-xl shadow transition-colors flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              <span>{isSaved ? 'ذخیره شد!' : 'ذخیره تغییرات'}</span>
            </button>
          </div>
        </form>
      </div>

      <AvatarCropModal
        imageSrc={cropImageSrc}
        onCancel={() => setCropImageSrc(null)}
        onConfirm={(cropped) => {
          setAvatarUrl(cropped);
          setCropImageSrc(null);
        }}
        confirmLabel="تایید کادر عکس"
      />
    </div>
  );
}
