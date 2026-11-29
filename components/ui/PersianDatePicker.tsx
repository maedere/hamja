'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Calendar, ChevronRight, ChevronLeft, X } from 'lucide-react';
import {
  JalaliDate,
  PERSIAN_MONTH_NAMES,
  PERSIAN_WEEKDAYS_SHORT,
  compareJalaliDates,
  formatJalaliString,
  getJalaliMonthLength,
  getJalaliWeekdayIndex,
  getTodayJalali,
  parseJalaliString,
} from '@/lib/jalali';
import { toPersianDigits } from '@/lib/persian-utils';

interface PersianDatePickerProps {
  value: string;
  onChange: (dateStr: string) => void;
  placeholder?: string;
  minDate?: string;
  initialViewDate?: string;
  align?: 'right' | 'left';
  accent?: 'terracotta' | 'forest';
  ariaLabel?: string;
  required?: boolean;
}

export default function PersianDatePicker({
  value,
  onChange,
  placeholder = 'انتخاب تاریخ',
  minDate,
  initialViewDate,
  align = 'right',
  accent = 'terracotta',
  ariaLabel,
  required = false,
}: PersianDatePickerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);

  const today = getTodayJalali();
  const parsedValue = parseJalaliString(value);
  const parsedMin = parseJalaliString(minDate);
  const parsedInitial = parseJalaliString(initialViewDate);

  const [viewYear, setViewYear] = useState<number>(
    parsedValue?.jy ?? parsedInitial?.jy ?? today.jy
  );
  const [viewMonth, setViewMonth] = useState<number>(
    parsedValue?.jm ?? parsedInitial?.jm ?? today.jm
  );

  // Sync displayed month when opening the picker
  const openPicker = () => {
    const target = parsedValue || parsedInitial || parsedMin || today;
    setViewYear(target.jy);
    setViewMonth(target.jm);
    setIsOpen(true);
  };

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };

    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const handlePrevMonth = () => {
    if (viewMonth === 1) {
      setViewMonth(12);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 12) {
      setViewMonth(1);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const monthLength = getJalaliMonthLength(viewYear, viewMonth);
  const firstWeekday = getJalaliWeekdayIndex(viewYear, viewMonth, 1); // 0=Sat..6=Fri

  const cells: (number | null)[] = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (let day = 1; day <= monthLength; day++) cells.push(day);

  const handleSelectDay = (day: number) => {
    const chosen: JalaliDate = { jy: viewYear, jm: viewMonth, jd: day };
    if (parsedMin && compareJalaliDates(chosen, parsedMin) < 0) return;
    onChange(formatJalaliString(chosen, true));
    setIsOpen(false);
  };

  const isTodayDisabled = parsedMin ? compareJalaliDates(today, parsedMin) < 0 : false;

  const activeRingClass =
    accent === 'forest'
      ? 'border-[#1E5647] ring-2 ring-[#1E5647]/20'
      : 'border-[#C25E38] ring-2 ring-[#C25E38]/20';

  const selectedDayBg =
    accent === 'forest'
      ? 'bg-[#1E5647] text-white font-bold shadow-xs'
      : 'bg-[#C25E38] text-white font-bold shadow-xs';

  const todayOutline =
    accent === 'forest'
      ? 'border border-[#1E5647] text-[#1E5647] font-bold'
      : 'border border-[#C25E38] text-[#C25E38] font-bold';

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <input
          type="text"
          readOnly
          required={required}
          aria-label={ariaLabel}
          value={value ? toPersianDigits(value) : ''}
          placeholder={placeholder}
          onClick={openPicker}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              openPicker();
            }
          }}
          className={`w-full px-3.5 py-2.5 pl-8 text-xs sm:text-sm border rounded-xl outline-none text-center font-medium cursor-pointer select-none transition-all bg-white ${
            isOpen ? activeRingClass : 'border-gray-300 hover:border-gray-400'
          }`}
        />
        {value ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChange('');
            }}
            aria-label="پاک کردن تاریخ"
            className="absolute left-2 top-1/2 -translate-y-1/2 p-1 rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : (
          <Calendar
            onClick={openPicker}
            className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
          />
        )}
      </div>

      {isOpen && (
        <>
          {/* Mobile backdrop */}
          <div
            className="fixed inset-0 z-50 bg-black/30 sm:hidden"
            onClick={() => setIsOpen(false)}
          />

          <div
            role="dialog"
            aria-label="انتخابگر تاریخ شمسی"
            className={`z-[60] bg-white rounded-2xl border border-[#EADFD5] shadow-xl p-3.5 w-[276px] max-sm:fixed max-sm:left-1/2 max-sm:top-1/2 max-sm:-translate-x-1/2 max-sm:-translate-y-1/2 sm:absolute sm:top-full sm:mt-1.5 ${
              align === 'left' ? 'sm:left-0' : 'sm:right-0'
            }`}
          >
            {/* Header: Month / Year Navigation */}
            <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-gray-100">
              <button
                type="button"
                onClick={handlePrevMonth}
                aria-label="ماه قبل"
                className="p-1.5 rounded-lg text-gray-600 hover:bg-[#FAF7F4] hover:text-[#C25E38] transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              <span className="text-xs font-extrabold text-[#1F2937]">
                {PERSIAN_MONTH_NAMES[viewMonth - 1]} {toPersianDigits(viewYear)}
              </span>

              <button
                type="button"
                onClick={handleNextMonth}
                aria-label="ماه بعد"
                className="p-1.5 rounded-lg text-gray-600 hover:bg-[#FAF7F4] hover:text-[#C25E38] transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>

            {/* Weekdays */}
            <div className="grid grid-cols-7 gap-1 mb-1.5 text-center">
              {PERSIAN_WEEKDAYS_SHORT.map((wd) => (
                <span key={wd} className="text-[11px] font-bold text-gray-400 py-1">
                  {wd}
                </span>
              ))}
            </div>

            {/* Days Grid */}
            <div className="grid grid-cols-7 gap-1 text-center">
              {cells.map((day, idx) => {
                if (day === null) {
                  return <div key={`empty-${idx}`} className="h-8" />;
                }

                const cellDate: JalaliDate = { jy: viewYear, jm: viewMonth, jd: day };
                const isDisabled = parsedMin ? compareJalaliDates(cellDate, parsedMin) < 0 : false;
                const isSelected =
                  parsedValue !== null && compareJalaliDates(cellDate, parsedValue) === 0;
                const isToday = compareJalaliDates(cellDate, today) === 0;

                return (
                  <button
                    key={`day-${day}`}
                    type="button"
                    disabled={isDisabled}
                    onClick={() => handleSelectDay(day)}
                    className={`h-8 w-full rounded-lg text-xs transition-all flex items-center justify-center ${
                      isDisabled
                        ? 'text-gray-300 cursor-not-allowed'
                        : isSelected
                        ? selectedDayBg
                        : isToday
                        ? `${todayOutline} hover:bg-[#FAF7F4]`
                        : 'text-gray-700 hover:bg-[#FAF7F4] hover:text-[#C25E38] font-medium'
                    }`}
                  >
                    {toPersianDigits(day)}
                  </button>
                );
              })}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-gray-100">
              <button
                type="button"
                disabled={isTodayDisabled}
                onClick={() => {
                  if (isTodayDisabled) return;
                  setViewYear(today.jy);
                  setViewMonth(today.jm);
                  onChange(formatJalaliString(today, true));
                  setIsOpen(false);
                }}
                className={`text-[11px] font-bold px-2 py-1 rounded-lg transition-colors ${
                  isTodayDisabled
                    ? 'text-gray-300 cursor-not-allowed'
                    : 'text-[#C25E38] hover:bg-[#FAF7F4]'
                }`}
              >
                امروز ({toPersianDigits(`${today.jy}/${String(today.jm).padStart(2, '0')}/${String(today.jd).padStart(2, '0')}`)})
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="text-[11px] font-semibold text-gray-500 hover:text-gray-800 px-2 py-1 rounded-lg hover:bg-gray-100 transition-colors"
              >
                بستن
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
