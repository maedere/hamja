'use client';

import React, { useMemo } from 'react';
import { MapPin, Info, Compass, X, Users, Sparkles } from 'lucide-react';
import { UserProfile } from '@/types/database';
import { toPersianDigits } from '@/lib/persian-utils';

interface CityCoordinate {
  name: string;
  topPercent: number;
  leftPercent: number;
  province?: string;
  hostCount: number;
  hasActiveHosts: boolean;
}

// Normalize Persian/Arabic characters for reliable city coordinate lookup
function normalizeCityName(name: string): string {
  return name.trim().replace(/ي/g, 'ی').replace(/ك/g, 'ک');
}

// Geographically calibrated coordinates for Iranian cities (Percentage relative to map container)
const CITY_COORDINATES: Record<string, { topPercent: number; leftPercent: number; province: string }> = {
  'تبریز': { topPercent: 15.8, leftPercent: 16.5, province: 'آذربایجان شرقی' },
  'مرند': { topPercent: 13.0, leftPercent: 14.5, province: 'آذربایجان شرقی' },
  'جلفا': { topPercent: 10.5, leftPercent: 16.0, province: 'آذربایجان شرقی' },
  'مراغه': { topPercent: 20.5, leftPercent: 17.5, province: 'آذربایجان شرقی' },
  'میانه': { topPercent: 20.5, leftPercent: 22.0, province: 'آذربایجان شرقی' },
  'ارومیه': { topPercent: 19.5, leftPercent: 11.5, province: 'آذربایجان غربی' },
  'خوی': { topPercent: 14.0, leftPercent: 11.0, province: 'آذربایجان غربی' },
  'مهاباد': { topPercent: 25.0, leftPercent: 14.0, province: 'آذربایجان غربی' },
  'اردبیل': { topPercent: 14.5, leftPercent: 25.0, province: 'اردبیل' },
  'رشت': { topPercent: 20.5, leftPercent: 30.0, province: 'گیلان' },
  'بندر انزلی': { topPercent: 18.5, leftPercent: 28.5, province: 'گیلان' },
  'لاهیجان': { topPercent: 21.5, leftPercent: 33.0, province: 'گیلان' },
  'ساری': { topPercent: 23.0, leftPercent: 47.0, province: 'مازندران' },
  'زیراب': { topPercent: 26.8, leftPercent: 46.8, province: 'مازندران' },
  'بابل': { topPercent: 24.0, leftPercent: 44.0, province: 'مازندران' },
  'آمل': { topPercent: 25.0, leftPercent: 41.5, province: 'مازندران' },
  'گرگان': { topPercent: 21.2, leftPercent: 56.5, province: 'گلستان' },
  'گنبد کاووس': { topPercent: 19.5, leftPercent: 60.0, province: 'گلستان' },
  'بجنورد': { topPercent: 20.0, leftPercent: 68.0, province: 'خراسان شمالی' },
  'مشهد': { topPercent: 27.9, leftPercent: 77.5, province: 'خراسان رضوی' },
  'درگز': { topPercent: 21.5, leftPercent: 75.0, province: 'خراسان رضوی' },
  'نیشابور': { topPercent: 29.0, leftPercent: 72.0, province: 'خراسان رضوی' },
  'سبزوار': { topPercent: 29.5, leftPercent: 66.5, province: 'خراسان رضوی' },
  'قوچان': { topPercent: 23.5, leftPercent: 74.0, province: 'خراسان رضوی' },
  'کاشمر': { topPercent: 35.5, leftPercent: 72.0, province: 'خراسان رضوی' },
  'بیرجند': { topPercent: 52.0, leftPercent: 75.0, province: 'خراسان جنوبی' },
  'تهران': { topPercent: 32.5, leftPercent: 40.5, province: 'تهران' },
  'کرج': { topPercent: 30.0, leftPercent: 35.0, province: 'البرز' },
  'اندیشه': { topPercent: 32.5, leftPercent: 34.5, province: 'تهران' },
  'شهریار': { topPercent: 33.5, leftPercent: 36.5, province: 'تهران' },
  'ورامین': { topPercent: 35.0, leftPercent: 42.5, province: 'تهران' },
  'قزوین': { topPercent: 27.5, leftPercent: 31.0, province: 'قزوین' },
  'زنجان': { topPercent: 25.5, leftPercent: 25.5, province: 'زنجان' },
  'سمنان': { topPercent: 32.0, leftPercent: 50.5, province: 'سمنان' },
  'گرمسار': { topPercent: 34.0, leftPercent: 46.5, province: 'سمنان' },
  'شاهرود': { topPercent: 28.0, leftPercent: 57.0, province: 'سمنان' },
  'سنندج': { topPercent: 34.5, leftPercent: 19.5, province: 'کردستان' },
  'دهگلان': { topPercent: 35.0, leftPercent: 22.5, province: 'کردستان' },
  'سقز': { topPercent: 29.0, leftPercent: 18.0, province: 'کردستان' },
  'بانه': { topPercent: 30.0, leftPercent: 15.5, province: 'کردستان' },
  'مریوان': { topPercent: 33.0, leftPercent: 16.0, province: 'کردستان' },
  'کرمانشاه': { topPercent: 41.3, leftPercent: 18.8, province: 'کرمانشاه' },
  'ایلام': { topPercent: 46.5, leftPercent: 16.0, province: 'ایلام' },
  'همدان': { topPercent: 37.5, leftPercent: 25.8, province: 'همدان' },
  'ملایر': { topPercent: 40.5, leftPercent: 27.0, province: 'همدان' },
  'اراک': { topPercent: 42.0, leftPercent: 31.0, province: 'مرکزی' },
  'ساوه': { topPercent: 37.0, leftPercent: 33.5, province: 'مرکزی' },
  'قم': { topPercent: 39.4, leftPercent: 37.5, province: 'قم' },
  'کاشان': { topPercent: 44.2, leftPercent: 41.0, province: 'اصفهان' },
  'اصفهان': { topPercent: 51.5, leftPercent: 41.5, province: 'اصفهان' },
  'فولادشهر': { topPercent: 56.0, leftPercent: 37.0, province: 'اصفهان' },
  'خوانسار': { topPercent: 48.0, leftPercent: 35.0, province: 'اصفهان' },
  'نجف‌آباد': { topPercent: 52.5, leftPercent: 37.5, province: 'اصفهان' },
  'خرم‌آباد': { topPercent: 45.5, leftPercent: 24.5, province: 'لرستان' },
  'بروجرد': { topPercent: 43.0, leftPercent: 26.5, province: 'لرستان' },
  'اهواز': { topPercent: 60.6, leftPercent: 25.0, province: 'خوزستان' },
  'دزفول': { topPercent: 53.0, leftPercent: 24.0, province: 'خوزستان' },
  'آبادان': { topPercent: 67.0, leftPercent: 23.5, province: 'خوزستان' },
  'خرمشهر': { topPercent: 66.0, leftPercent: 22.0, province: 'خوزستان' },
  'شهرکرد': { topPercent: 54.0, leftPercent: 34.5, province: 'چهارمحال و بختیاری' },
  'یاسوج': { topPercent: 64.0, leftPercent: 39.5, province: 'کهگیلویه و بویراحمد' },
  'شیراز': { topPercent: 70.2, leftPercent: 44.2, province: 'فارس' },
  'مرودشت': { topPercent: 67.5, leftPercent: 45.0, province: 'فارس' },
  'میمند': { topPercent: 74.0, leftPercent: 45.5, province: 'فارس' },
  'بوشهر': { topPercent: 74.5, leftPercent: 33.5, province: 'بوشهر' },
  'جزیره خارک': { topPercent: 72.5, leftPercent: 30.5, province: 'بوشهر' },
  'یزد': { topPercent: 56.7, leftPercent: 54.2, province: 'یزد' },
  'کرمان': { topPercent: 66.3, leftPercent: 65.0, province: 'کرمان' },
  'رفسنجان': { topPercent: 64.5, leftPercent: 60.5, province: 'کرمان' },
  'سیرجان': { topPercent: 70.5, leftPercent: 59.0, province: 'کرمان' },
  'بم': { topPercent: 70.0, leftPercent: 70.0, province: 'کرمان' },
  'بندرعباس': { topPercent: 83.2, leftPercent: 60.8, province: 'هرمزگان' },
  'میناب': { topPercent: 84.5, leftPercent: 66.0, province: 'هرمزگان' },
  'کیش': { topPercent: 86.5, leftPercent: 49.5, province: 'هرمزگان' },
  'قشم': { topPercent: 86.5, leftPercent: 59.5, province: 'هرمزگان' },
  'زاهدان': { topPercent: 71.2, leftPercent: 80.8, province: 'سیستان و بلوچستان' },
  'چابهار': { topPercent: 92.3, leftPercent: 80.0, province: 'سیستان و بلوچستان' },
};

// Major landmark hubs to always show as subtle reference points on Iran map
const BASE_HUBS = ['تهران', 'اصفهان', 'شیراز', 'مشهد', 'تبریز', 'رشت', 'یزد', 'بوشهر', 'کیش'];

interface IranMapProps {
  selectedCity: string;
  onSelectCity: (city: string) => void;
  users?: UserProfile[];
}

export default function IranMap({ selectedCity, onSelectCity, users = [] }: IranMapProps) {
  // Filter for actual hosts only (users who can host and are not traveler-only)
  const hostUsers = useMemo(() => {
    return users.filter(
      (u) =>
        !u.is_paused &&
        u.can_host !== false &&
        u.role !== 'traveler' &&
        u.hosting_status !== 'not_hosting'
    );
  }, [users]);

  // Aggregate host counts per city (only counting actual hosts!)
  const cityHostCounts = useMemo(() => {
    const counts: Record<string, { hosts: number }> = {};
    hostUsers.forEach((u) => {
      const cityName = u.city?.trim();
      if (cityName) {
        if (!counts[cityName]) {
          counts[cityName] = { hosts: 0 };
        }
        counts[cityName].hosts += 1;
      }
    });
    return counts;
  }, [hostUsers]);

  // Separate mapped cities (plotted on Iran map) from unmapped cities (rendered cleanly below)
  const { mappedCities, unmappedCities } = useMemo(() => {
    const citiesSet = new Set<string>();

    // 1. Add all cities where HOSTS actually exist
    Object.keys(cityHostCounts).forEach((c) => citiesSet.add(c));

    // 2. Add base hubs
    BASE_HUBS.forEach((c) => citiesSet.add(c));

    const mapped: CityCoordinate[] = [];
    const unmapped: { name: string; hostCount: number }[] = [];

    Array.from(citiesSet).forEach((cityName) => {
      const coord = CITY_COORDINATES[normalizeCityName(cityName)];
      const stats = cityHostCounts[cityName] || { hosts: 0 };

      if (coord) {
        mapped.push({
          name: cityName,
          topPercent: coord.topPercent,
          leftPercent: coord.leftPercent,
          province: coord.province,
          hostCount: stats.hosts,
          hasActiveHosts: stats.hosts > 0,
        });
      } else if (stats.hosts > 0) {
        unmapped.push({
          name: cityName,
          hostCount: stats.hosts,
        });
      }
    });

    return { mappedCities: mapped, unmappedCities: unmapped };
  }, [cityHostCounts]);

  const totalHosts = hostUsers.length;
  const activeCitiesCount = Object.keys(cityHostCounts).length;

  return (
    <div className="bg-white rounded-3xl p-4 sm:p-5 border border-[#EADFD5] shadow-sm flex flex-col justify-between">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h4 className="text-sm font-bold text-[#1F2937] flex items-center gap-1.5">
          <MapPin className="w-4 h-4 text-[#C25E38] shrink-0" />
          <span>میزبان‌های هم‌بام روی نقشه</span>
        </h4>
        <span className="text-[11px] text-gray-500 font-medium">
          {totalHosts > 0 ? (
            <>
              <span>{toPersianDigits(totalHosts)} میزبان در {toPersianDigits(activeCitiesCount)} شهر</span>
              <span className="sr-only">{toPersianDigits(totalHosts)} عضو در {toPersianDigits(activeCitiesCount)} شهر</span>
            </>
          ) : (
            'شهرهای فعال ایران'
          )}
        </span>
      </div>

      {/* Selected City Filter Pill Bar */}
      {selectedCity && (
        <div className="mb-3 px-3 sm:px-3.5 py-2 bg-[#FBF4F0] border border-[#C25E38]/30 rounded-2xl flex flex-wrap items-center justify-between gap-2 text-xs animate-fade-in">
          <span className="font-bold text-[#C25E38] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>فیلتر فعال: میزبان‌های شهر {selectedCity}</span>
          </span>
          <button
            onClick={() => onSelectCity('')}
            className="text-[11px] font-bold text-gray-600 hover:text-red-600 flex items-center gap-1 bg-white px-2.5 py-1 rounded-xl shadow-sm transition-colors shrink-0"
          >
            <X className="w-3 h-3" />
            <span>حذف فیلتر نقشه</span>
          </button>
        </div>
      )}

      {/* Interactive Map Visual Area */}
      <div className="relative w-full aspect-[600/540] sm:aspect-auto sm:h-96 bg-gradient-to-b from-[#F5F9FA] via-[#FCFAF7] to-[#F5F9FA] rounded-3xl border border-[#EADFD5] overflow-hidden flex items-center justify-center select-none shadow-inner">
        {/* Sea Background Labels */}
        <div className="absolute top-2.5 right-4 sm:right-6 z-0 flex items-center gap-1 text-[10px] sm:text-[11px] font-black text-sky-800/80 bg-sky-100/60 backdrop-blur-xs px-2 sm:px-2.5 py-0.5 rounded-full border border-sky-200/50">
          <span>دریای خزر</span>
        </div>

        <div className="absolute bottom-2.5 left-4 sm:left-6 z-0 flex items-center gap-1 text-[10px] sm:text-[11px] font-black text-sky-800/80 bg-sky-100/60 backdrop-blur-xs px-2 sm:px-2.5 py-0.5 rounded-full border border-sky-200/50">
          <span>خلیج فارس</span>
        </div>

        {/* Decorative Compass Rose */}
        <div className="absolute top-3 left-3 opacity-20 pointer-events-none">
          <Compass className="w-7 h-7 sm:w-8 sm:h-8 text-[#1E5647]" />
        </div>

        {/* Authentic SVG Map of Iran Vector Outline */}
        <svg
          viewBox="0 0 600 520"
          className="absolute inset-0 w-full h-full pointer-events-none"
        >
          {/* Subtle water waves for Caspian */}
          <path
            d="M 170 50 Q 230 70 300 65 T 400 55"
            fill="none"
            stroke="#BAE6FD"
            strokeWidth="3"
            strokeDasharray="4 6"
            opacity="0.6"
          />

          {/* Iran Mainland Silhouette Path */}
          <path
            d="M 75 75 
               C 95 65, 120 70, 140 60 
               C 150 55, 165 70, 175 80 
               C 195 95, 230 110, 260 112 
               C 290 114, 325 110, 350 90 
               C 370 75, 410 70, 440 85 
               C 470 95, 510 110, 520 135 
               C 530 155, 515 180, 505 200 
               C 495 230, 490 265, 495 295 
               C 500 325, 530 360, 535 400 
               C 538 435, 525 460, 505 475 
               C 475 480, 420 480, 375 460 
               C 350 450, 335 435, 330 420 
               C 320 405, 290 415, 260 410 
               C 225 405, 205 380, 190 355 
               C 180 340, 160 325, 140 315 
               C 125 300, 115 260, 110 220 
               C 105 185, 95 150, 85 120 
               Z"
            fill="#FFFFFF"
            stroke="#E0D3C5"
            strokeWidth="3"
            strokeLinejoin="round"
            className="filter drop-shadow-sm"
          />

          {/* Persian Gulf Islands: Kish & Qeshm */}
          <ellipse cx="300" cy="450" rx="8" ry="4" fill="#C25E38" fillOpacity="0.3" stroke="#C25E38" strokeWidth="1.5" />
          <ellipse cx="355" cy="450" rx="14" ry="5" fill="#1E5647" fillOpacity="0.3" stroke="#1E5647" strokeWidth="1.5" />

          {/* Stylized Alborz & Zagros Mountain Ridges */}
          <path
            d="M 180 120 Q 250 140 340 125"
            fill="none"
            stroke="#EADFD5"
            strokeWidth="2"
            strokeDasharray="2 3"
          />
          <path
            d="M 130 180 Q 180 270 270 370"
            fill="none"
            stroke="#EADFD5"
            strokeWidth="2"
            strokeDasharray="2 3"
          />
        </svg>

        {/* Dynamic City Markers */}
        {mappedCities.map((city) => {
          const isSelected = selectedCity === city.name;
          const hasHosts = city.hasActiveHosts;

          return (
            <button
              type="button"
              key={city.name}
              onClick={() => onSelectCity(isSelected ? '' : city.name)}
              style={{
                top: `${city.topPercent}%`,
                left: `${city.leftPercent}%`,
              }}
              title={`${city.name} (${city.province}) - ${city.hostCount > 0 ? `${toPersianDigits(city.hostCount)} میزبان` : 'بدون میزبان فعال'}`}
              className={`absolute -translate-x-1/2 -translate-y-1/2 group transition-all cursor-pointer ${
                isSelected ? 'scale-110 sm:scale-125 z-30' : hasHosts ? 'hover:scale-110 z-20' : 'hover:scale-110 opacity-75 hover:opacity-100 z-10'
              }`}
            >
              {/* Outer pulsing ring only for cities with registered hosts */}
              {hasHosts && !isSelected && (
                <span className="absolute -inset-1 rounded-full bg-[#C25E38]/20 animate-ping pointer-events-none" />
              )}

              <div
                className={`flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-[9.5px] sm:text-[11px] font-bold shadow-md transition-all ${
                  isSelected
                    ? 'bg-[#C25E38] text-white ring-2 sm:ring-4 ring-[#C25E38]/30 shadow-lg'
                    : hasHosts
                    ? 'bg-white text-gray-900 border-[1.5px] sm:border-2 border-[#C25E38] hover:bg-[#FBF4F0]'
                    : 'bg-white/90 text-gray-600 border border-gray-300 hover:border-[#C25E38]'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full shrink-0 ${
                    isSelected
                      ? 'bg-white'
                      : hasHosts
                      ? 'bg-[#C25E38]'
                      : 'bg-gray-400'
                  }`}
                />
                <span className="whitespace-nowrap">{city.name}</span>
                {hasHosts && (
                  <span
                    className={`text-[8px] sm:text-[9px] px-1 sm:px-1.5 py-0.2 rounded-full font-black ${
                      isSelected
                        ? 'bg-white/20 text-white'
                        : 'bg-[#C25E38] text-white'
                    }`}
                  >
                    {toPersianDigits(city.hostCount)}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Additional Unmapped Cities (prevents overlap at map center) */}
      {unmappedCities.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="text-gray-500 font-bold ml-1">سایر شهرها:</span>
          {unmappedCities.map((city) => {
            const isSelected = selectedCity === city.name;
            return (
              <button
                type="button"
                key={city.name}
                onClick={() => onSelectCity(isSelected ? '' : city.name)}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold transition-colors border ${
                  isSelected
                    ? 'bg-[#C25E38] text-white border-[#C25E38]'
                    : 'bg-[#FBF4F0] text-gray-800 border-[#C25E38]/30 hover:border-[#C25E38]'
                }`}
              >
                <span>{city.name}</span>
                <span
                  className={`text-[9px] px-1 rounded-full font-black ${
                    isSelected ? 'bg-white/20 text-white' : 'bg-[#C25E38] text-white'
                  }`}
                >
                  {toPersianDigits(city.hostCount)}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Safety & Instructions Footer */}
      <div className="mt-3 sm:mt-4 p-3 sm:p-3.5 bg-[#F9F8F6] rounded-2xl border border-[#EADFD5] text-[11px] text-gray-600 flex items-start gap-2 leading-relaxed">
        <Info className="w-4 h-4 text-[#C25E38] shrink-0 mt-0.5" />
        <div>
          <span className="font-bold text-gray-800">
            {totalHosts > 0
              ? `شبکه میزبانی هم‌بام با ${toPersianDigits(totalHosts)} میزبان فعال`
              : 'شروع شبکه هم‌بام'}
          </span>
          <p className="mt-0.5 font-medium">
            روی هر شهر با نشانگر نارنجی کلیک کنید تا میزبان‌های آن شهر نمایش داده شوند. کاربرانی که صرفاً قصد سفر و مهمان‌شدن دارند روی نقشه میزبان‌ها نشان داده نمی‌شوند.
          </p>
        </div>
      </div>
    </div>
  );
}
