'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Search,
  ShieldCheck,
  UserCheck,
  HeartHandshake,
  CheckCircle2,
  Lock,
  ArrowLeft,
  Sparkles,
  MapPin,
  Calendar,
  Compass,
  Users,
  Map,
  X,
  Camera,
  Compass as CompassIcon,
  Home,
  ArrowRight,
  KeyRound,
  Coffee,
  Check,
} from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import MemberCard from '@/components/members/MemberCard';
import VerificationModal from '@/components/modals/VerificationModal';
import LatestHostingsStories from '@/components/home/LatestHostingsStories';
import TrustSafetyShowcase from '@/components/TrustSafetyShowcase';
import { useAuth } from '@/lib/auth-context';
import { toPersianDigits } from '@/lib/persian-utils';

export default function HomePage() {
  const router = useRouter();
  const { usersList, refreshUsers, currentUser, isLoggedIn } = useAuth();
  const activeUsers = usersList.filter((u) => !u.is_paused);
  const isCurrentUserVerified = Boolean(
    currentUser?.is_identity_verified || currentUser?.verification_status === 'approved'
  );
  const [searchCity, setSearchCity] = useState('');
  const [hostingFilter, setHostingFilter] = useState<'all' | 'mutual' | 'host' | 'traveler'>('all');
  const [showVerifyModal, setShowVerifyModal] = useState(false);

  useEffect(() => {
    refreshUsers();
  }, [refreshUsers]);

  const handleOpenVerification = () => {
    if (!isLoggedIn) {
      router.push('/register?tab=login');
      return;
    }
    setShowVerifyModal(true);
  };

  const handleSearch = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const queryParams = new URLSearchParams();
    if (searchCity.trim()) queryParams.set('city', searchCity.trim());
    if (hostingFilter !== 'all') queryParams.set('type', hostingFilter);
    const queryString = queryParams.toString();
    router.push(`/explore${queryString ? `?${queryString}` : ''}`);
  };

  const handleQuickCitySelect = (city: string) => {
    setSearchCity(city);
    router.push(`/explore?city=${encodeURIComponent(city)}`);
  };

  const quickCities = ['تهران', 'اصفهان', 'شیراز', 'یزد', 'رشت', 'مشهد', 'تبریز', 'بوشهر'];

  return (
    <div className="min-h-screen flex flex-col bg-[#F9F8F6]">
      <Navbar />

      <main className="flex-1">
        {/* 1. Hero Section matching Page 3 of PDF */}
        <section className="relative pt-10 pb-16 lg:pt-16 lg:pb-24 overflow-hidden">
          {/* Subtle warm ambient background glow */}
          <div className="absolute top-0 right-1/4 w-96 h-96 bg-[#C25E38]/5 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 left-1/4 w-96 h-96 bg-[#1E5647]/5 rounded-full blur-3xl pointer-events-none" />

          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
              {/* Text content */}
              <div className="lg:col-span-7 space-y-6 text-right">
                {/* Primary H1 Brand Heading for SEO */}
                <h1 className="text-lg sm:text-xl font-black text-[#1F2937] flex flex-wrap items-center gap-2 tracking-tight">
                  <span className="text-[#C25E38]">هم‌بام</span>
                  <span className="text-xs sm:text-sm font-bold text-[#6B7280]">
                    — جامعه امن میزبانان و مسافران محلی ایران
                  </span>
                </h1>

                {/* Pill Badge */}
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#FBF4F0] border border-[#C25E38]/20 text-[#C25E38] text-xs font-bold shadow-xs">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>غریبه نیستیم؛ هنوز آشنا نشده‌ایم.</span>
                </div>

                <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-[#1F2937] leading-[1.3] tracking-tight">
                  <span>سفر به شهرها، ماندن در جمع دوستان؛</span>{' '}
                  <span className="text-[#C25E38] underline decoration-[#C25E38]/30 underline-offset-8">
                    میزبانی دوطرفه
                  </span>
                </h2>

                <p className="text-base sm:text-lg text-[#4B5563] leading-relaxed max-w-xl font-normal">
                  <span>جامعه‌ای امن از</span>{' '}
                  <span className="font-semibold text-[#1F2937]">میزبانان و مسافران محلی</span>.{' '}
                  <span>در</span>{' '}
                  <span className="font-bold text-[#C25E38]">هم‌بام</span>،{' '}
                  <span>مهمان دوستانت می‌شوی و روزی درِ خانه‌ات را به روی آن‌ها باز می‌کنی؛</span>{' '}
                  <span className="font-semibold text-[#1F2937]">بدون تبادل مالی</span>{' '}
                  <span>و بر پایه اعتماد و</span>{' '}
                  <span className="font-semibold text-[#1E5647]">مهمان‌نوازی اصیل ایرانی</span>.
                </p>

                <div className="flex flex-wrap items-center gap-4 pt-2">
                  {!isLoggedIn && (
                    <button
                      onClick={() => router.push('/register')}
                      className="px-6 py-3.5 bg-[#C25E38] hover:bg-[#A84E2D] text-white font-bold rounded-2xl shadow-md transition-all hover:shadow-xl hover:scale-102 active:scale-98 flex items-center gap-2 text-sm sm:text-base"
                    >
                      <span>عضویت رایگان در هم‌بام</span>
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                  )}

                  <Link
                    href="/explore"
                    className="px-6 py-3.5 bg-white hover:bg-gray-50 text-[#1F2937] font-bold rounded-2xl border border-[#EADFD5] shadow-xs transition-all hover:shadow text-sm sm:text-base flex items-center gap-2"
                  >
                    <Compass className="w-4 h-4 text-[#C25E38]" />
                    <span>کاوش اعضا و میزبانان</span>
                  </Link>
                </div>

                <div className="flex flex-wrap items-center gap-6 pt-3 text-xs text-[#6B7280]">
                  <span className="flex items-center gap-1.5 font-medium">
                    <CheckCircle2 className="w-4 h-4 text-[#1E5647]" />
                    <span>عضویت کاملاً رایگان</span>
                  </span>
                  <span className="flex items-center gap-1.5 font-medium">
                    <CheckCircle2 className="w-4 h-4 text-[#1E5647]" />
                    <span>احراز هویت سلفی و کدملی</span>
                  </span>
                  <span className="flex items-center gap-1.5 font-medium">
                    <CheckCircle2 className="w-4 h-4 text-[#1E5647]" />
                    <span>میزبانی با اعتماد دوطرفه</span>
                  </span>
                </div>
              </div>

              {/* Hero Image Card */}
              <div className="lg:col-span-5 relative">
                <div className="relative rounded-3xl overflow-hidden shadow-2xl border-4 border-white aspect-[4/5] sm:aspect-[4/5] max-w-md mx-auto group">
                  <img
                    src="/images/hero-hosting.jpg"
                    alt="یک خانه، شروع یک دوستی ماندگار"
                    className="w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent flex items-end p-6">
                    <div className="bg-white/95 backdrop-blur-md p-4 rounded-2xl text-right w-full border border-white/50 shadow-xl">
                      <p className="text-xs font-black text-[#1F2937] flex items-center gap-1.5">
                        <HeartHandshake className="w-4 h-4 text-[#C25E38]" />
                        <span>یک خانه امن، شروع یک دوستی ماندگار</span>
                      </p>
                      <p className="text-[11px] text-[#6B7280] mt-1 font-medium">
                        <span>میزبانی صمیمانه، چای دورهمی و آشنایی با دوستان جدید در سراسر ایران</span>
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Search Card matching modern community UX */}
            <div className="mt-12 bg-white rounded-3xl p-5 sm:p-6 shadow-xl border border-[#EADFD5] max-w-4xl mx-auto space-y-4">
              <form onSubmit={handleSearch} className="flex flex-col md:flex-row items-center gap-3">
                {/* Search Input */}
                <div className="flex-1 w-full flex items-center gap-3 px-4 py-3.5 bg-[#F9F8F6] rounded-2xl border border-gray-200 focus-within:border-[#C25E38] focus-within:bg-white transition-all shadow-xs">
                  <MapPin className="w-5 h-5 text-[#C25E38] shrink-0" />
                  <div className="flex-1 text-right">
                    <label className="block text-[10px] text-gray-400 font-bold">دوست داری کجا مهمان باشی یا میزبان شوی؟</label>
                    <input
                      type="text"
                      placeholder="نام شهر (مثال: اصفهان، شیراز، تبریز، رشت...)"
                      value={searchCity}
                      onChange={(e) => setSearchCity(e.target.value)}
                      className="w-full bg-transparent text-sm font-bold text-gray-800 placeholder-gray-400 outline-none mt-0.5"
                    />
                  </div>
                  {searchCity && (
                    <button
                      type="button"
                      onClick={() => setSearchCity('')}
                      className="text-gray-400 hover:text-gray-600 p-1"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Filter Pills */}
                <div className="flex items-center gap-1 bg-[#F9F8F6] p-1.5 rounded-2xl border border-gray-200 shrink-0 w-full md:w-auto justify-center">
                  <button
                    type="button"
                    onClick={() => setHostingFilter('all')}
                    className={`px-3 py-2 text-xs font-bold rounded-xl transition-all ${
                      hostingFilter === 'all'
                        ? 'bg-white text-[#C25E38] shadow-xs'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    همه
                  </button>
                  <button
                    type="button"
                    onClick={() => setHostingFilter('mutual')}
                    className={`px-3 py-2 text-xs font-bold rounded-xl transition-all ${
                      hostingFilter === 'mutual'
                        ? 'bg-white text-[#C25E38] shadow-xs'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    میزبانی متقابل
                  </button>
                  <button
                    type="button"
                    onClick={() => setHostingFilter('host')}
                    className={`px-3 py-2 text-xs font-bold rounded-xl transition-all ${
                      hostingFilter === 'host'
                        ? 'bg-white text-[#C25E38] shadow-xs'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    فقط میزبان
                  </button>
                  <button
                    type="button"
                    onClick={() => setHostingFilter('traveler')}
                    className={`px-3 py-2 text-xs font-bold rounded-xl transition-all ${
                      hostingFilter === 'traveler'
                        ? 'bg-white text-sky-700 shadow-xs'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    مسافران
                  </button>
                </div>

                {/* Search Button */}
                <button
                  type="submit"
                  className="w-full md:w-auto px-7 py-3.5 bg-[#C25E38] hover:bg-[#A84E2D] text-white font-bold rounded-2xl shadow transition-all hover:shadow-md flex items-center justify-center gap-2 shrink-0 text-sm active:scale-98"
                >
                  <Search className="w-4 h-4" />
                  <span>جستجو</span>
                </button>
              </form>

              {/* Quick City Suggestions Chips */}
              <div className="flex items-center gap-2 overflow-x-auto pt-2 border-t border-gray-100 pb-1 text-xs text-gray-500">
                <span className="shrink-0 font-bold flex items-center gap-1 text-gray-600">
                  <MapPin className="w-3.5 h-3.5 text-[#C25E38]" />
                  شهرهای پرطرفدار:
                </span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {quickCities.map((city) => (
                    <button
                      key={city}
                      type="button"
                      onClick={() => handleQuickCitySelect(city)}
                      className="px-3 py-1 rounded-xl bg-gray-50 hover:bg-[#FBF4F0] hover:text-[#C25E38] text-gray-700 font-semibold border border-gray-200 transition-colors shrink-0"
                    >
                      {city}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Featured Members Section matching Page 3 */}
        <section className="py-20 border-t border-[#EADFD5]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between mb-10 gap-4">
              <div className="text-right">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FBF4F0] text-[#C25E38] text-xs font-bold mb-2">
                  <HeartHandshake className="w-3.5 h-3.5" />
                  <span>آدم‌ها، بهترین بخش سفرند</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-black text-[#1F2937]">
                  <span>شاید دوست بعدی‌ات در</span>{' '}
                  <span className="text-[#C25E38]">هم‌بام</span>{' '}
                  <span>همین‌جاست</span>
                </h2>
                <p className="text-xs sm:text-sm text-gray-500 mt-1">
                  <span>با</span>{' '}
                  <span className="font-semibold text-gray-700">میزبانان و مسافران محلی</span>{' '}
                  {isLoggedIn ? (
                    <span>
                      در <span className="font-semibold text-[#C25E38]">هم‌بام</span> آشنا شو.
                    </span>
                  ) : (
                    <>
                      <span>آشنا شو؛ برای دیدن پروفایل کامل و پیام‌رسانی، عضو</span>{' '}
                      <span className="font-semibold text-[#C25E38]">هم‌بام</span>{' '}
                      <span>شو.</span>
                    </>
                  )}
                </p>
              </div>
            </div>

            {/* Grid of 4 Members or empty state */}
            {activeUsers.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {activeUsers.slice(0, 4).map((member) => (
                  <MemberCard key={member.id} member={member} />
                ))}
              </div>
            ) : (
              <div className="p-8 sm:p-14 text-center bg-white rounded-3xl border border-[#EADFD5] space-y-4 shadow-sm">
                <div className="w-16 h-16 rounded-2xl bg-[#C25E38]/10 text-[#C25E38] flex items-center justify-center mx-auto">
                  <UserCheck className="w-8 h-8" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base sm:text-lg font-black text-gray-800">
                    هنوز کاربری ثبت‌نام نکرده است
                  </h3>
                  <p className="text-xs text-gray-500 max-w-md mx-auto leading-relaxed">
                    با عضویت در هم‌بام، اولین میزبان یا مسافر باشید و پروفایل خود را ثبت کنید تا جامعه هم‌بام گسترش یابد.
                  </p>
                </div>
                {!isLoggedIn && (
                  <div>
                    <Link
                      href="/register"
                      className="inline-flex items-center gap-2 px-6 py-3 bg-[#C25E38] hover:bg-[#A84E2D] text-white text-xs font-bold rounded-2xl shadow transition-colors"
                    >
                      عضویت و ثبت اولین پروفایل
                    </Link>
                  </div>
                )}
              </div>
            )}

            {/* View All Members CTA at the end of the members list */}
            <div className="mt-8 flex justify-center">
              <Link
                href="/explore"
                className="inline-flex items-center gap-2 px-7 py-3 bg-white border border-[#EADFD5] rounded-2xl text-sm font-bold text-[#C25E38] hover:bg-[#FBF4F0] transition-colors shadow-xs"
              >
                <span>مشاهده همه اعضا</span>
                <ArrowLeft className="w-4 h-4" />
              </Link>
            </div>

            {/* Privacy Note banner matching Page 3 (hidden once logged in) */}
            {!isLoggedIn && (
              <div className="mt-8 p-4 rounded-2xl bg-[#F0EDE8] border border-[#EADFD5] text-center text-xs text-gray-600 flex items-center justify-center gap-2 font-medium">
                <Lock className="w-4 h-4 text-gray-500 shrink-0" />
                <span>
                  برای حفظ حریم خصوصی اعضا، پروفایل کامل، نشانی خانه و پیام‌رسان پس از عضویت در هم‌بام در دسترس قرار می‌گیرد.
                </span>
              </div>
            )}
          </div>
        </section>

        {/* 3. Three Steps Section - Ultra-Minimal Connected Flow matching approved concept */}
        <section id="mutual" className="py-24 bg-[#F9F8F6] border-y border-[#EADFD5]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            {/* Header */}
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-[#1F2937] mb-4 tracking-tight">
              <span>سه قدم تا یک آشنایی تازه در</span>{' '}
              <span className="text-[#C25E38]">هم‌بام</span>
            </h2>
            <p className="text-sm sm:text-base text-gray-500 max-w-2xl mx-auto mb-20 sm:mb-24 leading-relaxed font-normal">
              <span>در</span>{' '}
              <span className="font-semibold text-[#1F2937]">هم‌بام</span>{' '}
              <span>همه چیز بر پایه</span>{' '}
              <span className="font-semibold text-[#1E5647]">شفافیت، احترام و مهمان‌نوازی</span>{' '}
              <span>استوار است.</span>
            </p>

            {/* Steps Row with RTL Curved Connectors */}
            <div className="relative max-w-4xl mx-auto">
              {/* Desktop Curved Dashed SVG Arrows (RTL direction: Step 1 -> Step 2 -> Step 3) */}
              <div className="hidden md:block absolute top-10 inset-x-0 w-full pointer-events-none z-0">
                <svg
                  className="w-full h-16 overflow-visible"
                  viewBox="0 0 800 60"
                  fill="none"
                  preserveAspectRatio="none"
                >
                  <defs>
                    <marker
                      id="minimalArrow"
                      viewBox="0 0 10 10"
                      refX="5"
                      refY="5"
                      markerWidth="6"
                      markerHeight="6"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 1.5 L 7 5 L 0 8.5 z" fill="#9CA3AF" />
                    </marker>
                  </defs>

                  {/* Curve 1: Right to Middle (Step 1 to Step 2) */}
                  <path
                    d="M 590 30 C 530 65, 470 65, 410 30"
                    stroke="#D1D5DB"
                    strokeWidth="1.8"
                    strokeDasharray="5 5"
                    strokeLinecap="round"
                    markerEnd="url(#minimalArrow)"
                  />

                  {/* Curve 2: Middle to Left (Step 2 to Step 3) */}
                  <path
                    d="M 330 30 C 270 65, 210 65, 150 30"
                    stroke="#D1D5DB"
                    strokeWidth="1.8"
                    strokeDasharray="5 5"
                    strokeLinecap="round"
                    markerEnd="url(#minimalArrow)"
                  />
                </svg>
              </div>

              {/* 3 Steps Columns */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-12 sm:gap-14 relative z-10">
                {/* Step 1: Right in RTL */}
                <div className="flex flex-col items-center text-center">
                  {/* Flat Terracotta Teardrop Icon */}
                  <div className="w-24 h-24 rounded-[36px] rounded-bl-md bg-[#C25E38] text-white flex items-center justify-center shadow-md mb-7 hover:scale-105 transition-transform duration-300">
                    <ShieldCheck className="w-11 h-11 text-white stroke-[2.2]" />
                  </div>

                  <h3 className="text-lg sm:text-xl font-black text-[#1F2937] mb-2.5">
                    ۱. احراز هویت با سلفی و کدملی
                  </h3>

                  <p className="text-xs sm:text-sm text-gray-500 leading-relaxed font-normal max-w-[240px]">
                    یک پروفایل واقعی بسازید؛ اعتماد در همین‌جا شروع می‌شود تا با خیالی آسوده همراه جمع شوید.
                  </p>
                </div>

                {/* Step 2: Middle */}
                <div className="flex flex-col items-center text-center">
                  {/* Flat Dark Green Teardrop Icon */}
                  <div className="w-24 h-24 rounded-[36px] rounded-bl-md bg-[#1E5647] text-white flex items-center justify-center shadow-md mb-7 hover:scale-105 transition-transform duration-300">
                    <CompassIcon className="w-11 h-11 text-white stroke-[2.2]" />
                  </div>

                  <h3 className="text-lg sm:text-xl font-black text-[#1F2937] mb-2.5">
                    ۲. تعیین وضعیت مسافر یا میزبان
                  </h3>

                  <p className="text-xs sm:text-sm text-gray-500 leading-relaxed font-normal max-w-[240px]">
                    مشخص کنید چطور می‌خواهید همراه باشید؛ شرایط خانه یا برنامه‌های سفر پیش‌رو را بنویسید.
                  </p>
                </div>

                {/* Step 3: Left */}
                <div className="flex flex-col items-center text-center">
                  {/* Flat Terracotta Teardrop Icon */}
                  <div className="w-24 h-24 rounded-[36px] rounded-bl-md bg-[#C25E38] text-white flex items-center justify-center shadow-md mb-7 hover:scale-105 transition-transform duration-300">
                    <HeartHandshake className="w-11 h-11 text-white stroke-[2.2]" />
                  </div>

                  <h3 className="text-lg sm:text-xl font-black text-[#1F2937] mb-2.5">
                    ۳. پیوند دوطرفه و میزبانی رایگان
                  </h3>

                  <p className="text-xs sm:text-sm text-gray-500 leading-relaxed font-normal max-w-[240px]">
                    آشنا شوید، هماهنگ کنید و درِ خانه را باز کنید و در سفر بعدی در شهر او مهمانش شوید.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Interactive Map Preview Banner */}
        <section className="py-14 bg-gradient-to-r from-[#1E5647] via-[#164236] to-[#1E5647] text-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col md:flex-row items-center justify-between gap-8">
              <div className="space-y-3 text-right">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-white text-xs font-bold border border-white/20">
                  <Map className="w-3.5 h-3.5 text-amber-300" />
                  <span>نقشه زنده میزبانان ایران</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-black">
                  <span>در کدام شهرها میزبان</span>{' '}
                  <span className="text-amber-300">هم‌بام</span>{' '}
                  <span>داریم؟</span>
                </h2>
                <p className="text-xs sm:text-sm text-white/80 max-w-xl leading-relaxed">
                  <span>از تبریز و رشت تا یزد، اصفهان، شیراز و بوشهر؛ با</span>{' '}
                  <span className="font-bold text-white">نقشه تعاملی هم‌بام</span>{' '}
                  <span>موقعیت میزبانان را جستجو کنید و مقصد سفر بعدیتان را بیابید.</span>
                </p>
              </div>

              <Link
                href="/explore"
                className="px-6 py-3.5 bg-white text-[#1E5647] hover:bg-gray-100 font-extrabold rounded-2xl shadow-lg transition-all hover:scale-102 flex items-center gap-2 shrink-0 text-sm"
              >
                <span>مشاهده نقشه ایران</span>
                <ArrowLeft className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </section>

        {/* 5. Trust & Safety Section matching Approved High-fidelity Design */}
        <TrustSafetyShowcase
          isVerified={isCurrentUserVerified}
          onOpenVerification={handleOpenVerification}
        />

        {/* 6. Real Stories & Latest 5 Hostings Showcase */}
        <LatestHostingsStories />

        {/* 7. Call to Action Banner matching Page 3 */}
        <section className="py-12 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-gradient-to-r from-[#C25E38] via-[#B8532F] to-[#A84E2D] rounded-3xl p-8 sm:p-14 text-white text-center sm:text-right flex flex-col sm:flex-row items-center justify-between gap-8 shadow-2xl relative overflow-hidden">
            <div className="space-y-3 relative z-10">
              <h2 className="text-2xl sm:text-3xl font-black">
                <span>خانه تو، مقصد بعدی یک دوست در</span>{' '}
                <span className="underline decoration-white/40 underline-offset-8">هم‌بام</span>؛{' '}
                <span>آماده‌ای؟</span>
              </h2>
              <p className="text-xs sm:text-sm text-white/90 max-w-lg leading-relaxed font-medium">
                <span>به جمعی بپیوند که در آن،</span>{' '}
                <span className="font-bold text-white">سفر با آشنایی شروع می‌شود</span>{' '}
                <span>و با دوستی ادامه پیدا می‌کند.</span>
              </p>
            </div>
            {!isLoggedIn && (
              <button
                onClick={() => router.push('/register')}
                className="px-8 py-4 bg-white text-[#C25E38] hover:bg-gray-50 font-black rounded-2xl shadow-xl transition-all shrink-0 text-sm sm:text-base hover:scale-102 active:scale-98 relative z-10"
              >
                شروع عضویت رایگان ←
              </button>
            )}
          </div>
        </section>
      </main>

      <Footer />

      {/* Identity Verification Modal */}
      <VerificationModal
        isOpen={showVerifyModal}
        onClose={() => setShowVerifyModal(false)}
      />
    </div>
  );
}
