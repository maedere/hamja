import React from 'react';
import Link from 'next/link';
import { Mail } from 'lucide-react';

function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

export default function Footer() {
  return (
    <footer id="contact" className="bg-[#1E5647] text-[#EBF5F1] pt-14 pb-10 border-t border-[#164337]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 pb-12 border-b border-white/10">
          {/* Brand & Mission Column */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-[#FAF5EE] p-1 flex items-center justify-center shadow-xs shrink-0">
                <img
                  src="/images/logo-icon.png"
                  alt="لوگوی هم‌بام"
                  className="w-full h-full object-contain"
                />
              </div>
              <span className="text-2xl font-black text-white">هم‌بام</span>
              <span className="text-xs text-white/70 mr-2 border-r border-white/20 pr-2">
                خانه‌ای به وسعت دوستی
              </span>
            </div>
            <p className="text-sm text-white/80 leading-relaxed max-w-sm">
              هم‌بام، جمعی برای سفرهای انسانی‌تر؛ جایی برای آشنایی با آدم‌های محلی و تجربه میزبانی رایگان و دوطرفه. در هم‌بام، خانه مقصد بعدی یک دوست است.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-2.5">
              <span className="text-xs text-white/70">ارتباط با هم‌بام:</span>
              <a
                href="https://www.instagram.com/hambam.ir/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors text-xs font-semibold"
                aria-label="اینستاگرام هم‌بام"
              >
                <InstagramIcon className="w-3.5 h-3.5" />
                <span dir="ltr">@hambam.ir</span>
              </a>
              <a
                href="mailto:hambamclub@gmail.com"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors text-xs font-semibold"
                aria-label="ایمیل هم‌بام"
              >
                <Mail className="w-3.5 h-3.5" />
                <span dir="ltr">hambamclub@gmail.com</span>
              </a>
            </div>
          </div>

          {/* Column: جامعه */}
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-white tracking-wide">جامعه</h4>
            <ul className="space-y-2 text-sm text-white/75">
              <li>
                <Link href="/explore" className="hover:text-white transition-colors">
                  کاوش اعضا
                </Link>
              </li>
              <li>
                <Link href="/#mutual" className="hover:text-white transition-colors">
                  میزبانی متقابل
                </Link>
              </li>
              <li>
                <Link href="/#stories" className="hover:text-white transition-colors">
                  داستان‌های هم‌بام
                </Link>
              </li>
            </ul>
          </div>

          {/* Column: قوانین و امنیت */}
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-white tracking-wide">قوانین و امنیت</h4>
            <ul className="space-y-2 text-sm text-white/75">
              <li>
                <Link href="/#trust" className="hover:text-white transition-colors">
                  راهنمای سفر امن
                </Link>
              </li>
              <li>
                <Link href="/#trust" className="hover:text-white transition-colors">
                  احراز هویت اعضا
                </Link>
              </li>
              <li>
                <Link href="/#trust" className="hover:text-white transition-colors">
                  اعتماد و حریم خصوصی
                </Link>
              </li>
            </ul>
          </div>

          {/* Column: پشتیبانی و تماس */}
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-white tracking-wide">ارتباط با ما</h4>
            <ul className="space-y-2.5 text-sm text-white/80">
              <li>
                <a
                  href="mailto:hambamclub@gmail.com"
                  className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
                >
                  <Mail className="w-3.5 h-3.5 shrink-0" />
                  <span dir="ltr" className="text-xs font-mono">hambamclub@gmail.com</span>
                </a>
              </li>
              <li>
                <a
                  href="https://www.instagram.com/hambam.ir/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
                >
                  <InstagramIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>اینستاگرام هم‌بام (<span dir="ltr">@hambam.ir</span>)</span>
                </a>
              </li>
              <li>
                <a
                  href="mailto:hambamclub@gmail.com?subject=گزارش%20مشکل%20یا%20پیشنهاد"
                  className="hover:text-white transition-colors text-xs"
                >
                  گزارش مشکل و پشتیبانی
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Copyright */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between text-xs text-white/60 gap-4">
          <p>© ۱۴۰۵ هم‌بام؛ ساخته‌شده برای دوستی، سفر و اعتماد.</p>
          <div className="flex items-center gap-6">
            <span>تأیید هویت و امنیت سفر</span>
            <span className="w-1.5 h-1.5 rounded-full bg-white/30" />
            <span>میزبانی محلی بدون تبادل مالی</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
