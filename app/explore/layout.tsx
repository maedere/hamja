import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'کاوش اعضا و میزبانان شهرهای ایران',
  description:
    'جستجوی میزبانان و مسافران هم‌بام (هم بام) در شهرهای ایران روی نقشه تعاملی برای سفر دوستانه و میزبانی متقابل بدون هزینه.',
  alternates: {
    canonical: '/explore',
  },
};

export default function ExploreLayout({ children }: { children: React.ReactNode }) {
  return children;
}
