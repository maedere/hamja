export function getSiteUrl(): string {
  const isPreview = process.env.VERCEL_ENV === 'preview';
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    (isPreview && process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL.trim()}`
      : '') ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim()}`
      : '') ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL.trim()}` : '') ||
    'https://hambamclub.ir';

  return raw.replace(/\/+$/, '');
}

export const SITE_BRAND = {
  name: 'هم‌بام',
  spacedName: 'هم بام',
  compactName: 'همبام',
  englishName: 'Hambam',
  tagline: 'سفر به شهرها، ماندن در جمع دوستان؛ میزبانی دوطرفه',
  description:
    'هم‌بام (هم بام) جامعه‌ای امن از میزبانان و مسافران محلی ایرانی برای میزبانی متقابل، اقامت دوستانه بدون تبادل مالی و سفرهای انسانی در شهرهای ایران است.',
  instagram: 'https://www.instagram.com/hambam.ir/',
  email: 'hambamclub@gmail.com',
};
