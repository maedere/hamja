import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'ثبت‌نام و ورود به هم‌بام',
  description:
    'عضویت رایگان در هم‌بام (هم بام) به عنوان میزبان یا مسافر و پیوستن به جامعه سفرهای انسانی و میزبانی دوطرفه در ایران.',
  alternates: {
    canonical: '/register',
  },
};

export default function RegisterLayout({ children }: { children: React.ReactNode }) {
  return children;
}
