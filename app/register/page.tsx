'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  User,
  Phone,
  Camera,
  MapPin,
  Briefcase,
  Home,
  ShieldCheck,
  CheckCircle2,
  Users,
  Compass,
  ArrowLeft,
  ArrowRight,
  Sparkles,
  Lock,
  Upload,
  AlertCircle,
  LogIn,
  HeartHandshake,
  Check,
  Eye,
  EyeOff,
} from 'lucide-react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import AvatarCropModal from '@/components/modals/AvatarCropModal';
import { useAuth } from '@/lib/auth-context';
import { GuestPreference, SleepingArrangement, UserRole } from '@/types/database';
import { DEFAULT_AVATAR } from '@/lib/persian-utils';
import { parsePersianNumber, toEnglishDigits, toPersianDigits } from '@/lib/persian-utils';
import { readImageFileAsDataUrl } from '@/lib/image-utils';

export default function RegisterPage() {
  const router = useRouter();
  const { register, login, isUsernameTaken } = useAuth();

  const [activeTab, setActiveTab] = useState<'register' | 'login'>('register');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const tab = new URLSearchParams(window.location.search).get('tab');
    if (tab === 'login') {
      setActiveTab('login');
    } else if (tab === 'register') {
      setActiveTab('register');
    }
  }, []);

  // Wizard Step State (1 to 5)
  const [currentStep, setCurrentStep] = useState<number>(1);

  // Avatar Upload & Crop
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [cropImageSrc, setCropImageSrc] = useState<string | null>(null);

  // Password Visibility Toggles
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);

  // Login Form State
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);

  // Step 1: Credentials & Phone (Mandatory)
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [phoneDuplicate, setPhoneDuplicate] = useState(false);
  const [isCheckingPhone, setIsCheckingPhone] = useState(false);
  const [isCheckingStep1, setIsCheckingStep1] = useState(false);

  // Step 2: Personal Profile
  const [fullName, setFullName] = useState('');
  const [city, setCity] = useState('');
  const [age, setAge] = useState('');
  const [jobEducation, setJobEducation] = useState('');
  const [instagram, setInstagram] = useState('');
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);

  // Step 3: Role & Hosting / Travel Details
  const [selectedRole, setSelectedRole] = useState<UserRole>('both');
  const canHost = selectedRole === 'both' || selectedRole === 'host';
  const [maxGuests, setMaxGuests] = useState('2');
  const [guestPreference, setGuestPreference] = useState<GuestPreference>('any');
  const [sleepingArrangement, setSleepingArrangement] = useState<SleepingArrangement>('private_with_bed');
  const [rulePet, setRulePet] = useState(false);
  const [ruleSmoking, setRuleSmoking] = useState(false);
  const [ruleCurfew, setRuleCurfew] = useState(false);
  const [customRule, setCustomRule] = useState('');
  const [targetDestination, setTargetDestination] = useState('');
  const [targetDates, setTargetDates] = useState('');
  const [targetGuests, setTargetGuests] = useState('1');

  // Step 3 Optional Home & Amenities Details (for Hosts)
  const AVAILABLE_AMENITIES = [
    'اینترنت وای‌فای',
    'حمام و سرویس بهداشتی',
    'آشپزخانه برای پخت‌وپز',
    'سیستم سرمایش و گرمایش',
    'ماشین لباسشویی',
    'پارکینگ اختصاصی',
    'فضای کار با لپ‌تاپ (میز کار)',
    'آسانسور',
    'حیاط یا بالکن',
    'یخچال و چای‌ساز',
  ];
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([]);
  const [neighborhoodName, setNeighborhoodName] = useState('');
  const [homeDescription, setHomeDescription] = useState('');
  const [homePhotos, setHomePhotos] = useState<string[]>([]);

  const toggleAmenity = (item: string) => {
    setSelectedAmenities((prev) =>
      prev.includes(item) ? prev.filter((a) => a !== item) : [...prev, item]
    );
  };

  const handleHomePhotosUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const remainingSlots = 2 - homePhotos.length;
    if (remainingSlots <= 0) {
      alert('حداکثر می‌توانید ۲ تصویر از خانه یا اتاق بارگذاری فرمایید.');
      return;
    }

    const filesToRead = Array.from(files).slice(0, remainingSlots);
    filesToRead.forEach((file) => {
      if (file.size > 2 * 1024 * 1024) {
        alert('حجم هر تصویر باید کمتر از ۲ مگابایت باشد.');
        return;
      }
      const reader = new FileReader();
      reader.onload = (uploadEvent) => {
        const base64 = uploadEvent.target?.result as string;
        if (base64) {
          setHomePhotos((prev) => [...prev, base64].slice(0, 2));
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const removeHomePhoto = (indexToRemove: number) => {
    setHomePhotos((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  // Step 4: Bio, Interests & Languages
  const [bioHeadline, setBioHeadline] = useState('');
  const [aboutMe, setAboutMe] = useState('');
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
    'دوچرخه‌سواری',
  ];
  const [selectedInterests, setSelectedInterests] = useState<string[]>(['سفر و ماجراجویی', 'عکاسی']);
  const [customInterest, setCustomInterest] = useState('');

  const PRESET_LANGUAGES = [
    'فارسی (مادری)',
    'انگلیسی',
    'ترکی',
    'کردی',
    'عربی',
    'فرانسوی',
    'آلمانی',
  ];
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>(['فارسی (مادری)']);
  const [customLanguage, setCustomLanguage] = useState('');

  // Step 5: Agreements
  const [agreeId, setAgreeId] = useState(false);
  const [agreeEthic, setAgreeEthic] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Avatar handler
  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const rawDataUrl = await readImageFileAsDataUrl(file);
      setCropImageSrc(rawDataUrl);
    } catch (err: any) {
      alert(err?.message || 'خطا در خواندن فایل تصویر.');
    } finally {
      e.target.value = '';
    }
  };

  // Real-time auto conversion for inputs
  const handleUsernameChange = (val: string) => {
    const clean = toEnglishDigits(val).toLowerCase().replace(/[^a-z0-9_.]/g, '');
    setUsername(clean);
    if (!clean.trim()) {
      setUsernameError('نام کاربری نمی‌تواند خالی باشد');
    } else if (clean.length < 3) {
      setUsernameError('نام کاربری باید حداقل ۳ کاراکتر باشد.');
    } else if (isUsernameTaken(clean)) {
      setUsernameError('این نام کاربری قبلاً توسط کاربر دیگری انتخاب شده است.');
    } else {
      setUsernameError(null);
    }
  };

  const handlePasswordChange = (val: string) => {
    const clean = toEnglishDigits(val);
    setPassword(clean);
  };

  const isValidClientPhone = (clean: string): boolean => {
    return (
      /^09\d{9}$/.test(clean) &&
      !/^09(\d)\1{8}$/.test(clean) &&
      clean !== '09123456789' &&
      clean !== '09987654321' &&
      clean !== '09012345678'
    );
  };

  const handlePhoneChange = (val: string) => {
    let clean = toEnglishDigits(val).replace(/[^0-9]/g, '');
    if (clean.startsWith('0098')) clean = '0' + clean.slice(4);
    else if (clean.startsWith('98') && clean.length >= 12) clean = '0' + clean.slice(2);
    clean = clean.slice(0, 11);

    setPhone(clean);
    setPhoneDuplicate(false);
    if (!clean) {
      setPhoneError(null);
    } else if (!clean.startsWith('09')) {
      setPhoneError('شماره موبایل باید با ۰۹ شروع شود (مانند 09123456789).');
    } else if (clean.length !== 11) {
      setPhoneError('شماره تماس باید دقیقاً ۱۱ رقم باشد.');
    } else if (!isValidClientPhone(clean)) {
      setPhoneError('لطفاً شماره موبایل واقعی خود را وارد کنید (شماره‌های آزمایشی مجاز نیستند).');
    } else {
      setPhoneError(null);
    }
  };

  useEffect(() => {
    if (activeTab !== 'register' || currentStep !== 1) return;
    const clean = toEnglishDigits(phone).trim();
    if (!isValidClientPhone(clean)) {
      setIsCheckingPhone(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsCheckingPhone(true);
      try {
        const res = await fetch('/api/auth/check-availability', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: clean }),
          signal: controller.signal,
        });
        const data = await res.json();
        if (!res.ok) {
          if (data?.error) setPhoneError(data.error);
          return;
        }
        if (data.phoneTaken) {
          setPhoneDuplicate(true);
          setPhoneError(
            data.phoneError ||
              'این شماره موبایل قبلاً در هم‌بام ثبت شده است. لطفاً وارد حساب خود شوید یا شماره دیگری وارد کنید.'
          );
        } else if (!data.phoneValid && data.phoneError) {
          setPhoneDuplicate(false);
          setPhoneError(data.phoneError);
        } else {
          setPhoneDuplicate(false);
          setPhoneError(null);
        }
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          // Silent on background check; goToNextStep will verify
        }
      } finally {
        setIsCheckingPhone(false);
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [phone, activeTab, currentStep]);

  const handleAgeChange = (val: string) => {
    const clean = toEnglishDigits(val).replace(/[^0-9]/g, '');
    setAge(clean);
  };

  const toggleInterest = (tag: string) => {
    setSelectedInterests((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const addCustomInterest = () => {
    const val = customInterest.trim();
    if (val && !selectedInterests.includes(val)) {
      setSelectedInterests((prev) => [...prev, val]);
      setCustomInterest('');
    }
  };

  const toggleLanguage = (lang: string) => {
    setSelectedLanguages((prev) =>
      prev.includes(lang) ? prev.filter((l) => l !== lang) : [...prev, lang]
    );
  };

  const addCustomLanguage = () => {
    const val = customLanguage.trim();
    if (val && !selectedLanguages.includes(val)) {
      setSelectedLanguages((prev) => [...prev, val]);
      setCustomLanguage('');
    }
  };

  // Step Validation & Navigation
  const goToNextStep = async () => {
    // Step 1 Validation: Username, Password, Phone (Mandatory)
    if (currentStep === 1) {
      if (!username.trim()) {
        alert('لطفاً نام کاربری خود را وارد فرمایید.');
        return;
      }
      if (username.length < 3) {
        alert('نام کاربری باید حداقل ۳ کاراکتر انگلیسی باشد.');
        return;
      }
      if (usernameError || isUsernameTaken(username)) {
        alert('نام کاربری وارد شده تکراری است. لطفاً نام کاربری دیگری انتخاب فرمایید.');
        return;
      }
      if (!password.trim() || password.length < 4) {
        alert('رمز عبور باید حداقل ۴ کاراکتر باشد.');
        return;
      }
      const normalizedPhone = toEnglishDigits(phone).trim();
      if (!isValidClientPhone(normalizedPhone)) {
        const msg = !normalizedPhone
          ? 'وارد کردن شماره همراه الزامی است (۱۱ رقم و با ۰۹ شروع شود).'
          : !normalizedPhone.startsWith('09')
          ? 'شماره همراه باید با ۰۹ شروع شود (مانند 09123456789).'
          : normalizedPhone.length !== 11
          ? 'شماره همراه باید دقیقاً ۱۱ رقم باشد (مانند 09123456789).'
          : 'لطفاً شماره موبایل واقعی خود را وارد کنید (شماره‌های آزمایشی یا تکراری مجاز نیستند).';
        setPhoneError(msg);
        alert(msg);
        return;
      }
      if (phoneDuplicate) {
        alert(
          phoneError ||
            'این شماره موبایل قبلاً در هم‌بام ثبت شده است. لطفاً وارد حساب خود شوید یا شماره دیگری وارد کنید.'
        );
        return;
      }

      // Server-side availability check right at Step 1 (prevents advancing with duplicate phone or username)
      setIsCheckingStep1(true);
      try {
        const res = await fetch('/api/auth/check-availability', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: username.trim().toLowerCase(),
            phone: normalizedPhone,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          alert(data?.error || 'خطا در بررسی اطلاعات. لطفاً دوباره تلاش کنید.');
          return;
        }
        if (data.usernameTaken || data.usernameError) {
          const msg = data.usernameError || 'این نام کاربری قبلاً توسط کاربر دیگری انتخاب شده است.';
          setUsernameError(msg);
          alert(msg);
          return;
        }
        if (data.phoneTaken || !data.phoneValid) {
          const msg =
            data.phoneError ||
            'این شماره موبایل قبلاً در هم‌بام ثبت شده است. لطفاً وارد حساب خود شوید یا شماره دیگری وارد کنید.';
          setPhoneDuplicate(Boolean(data.phoneTaken));
          setPhoneError(msg);
          alert(msg);
          return;
        }
      } catch {
        alert('خطا در برقراری ارتباط با سرور برای بررسی شماره و نام کاربری. لطفاً دوباره تلاش کنید.');
        return;
      } finally {
        setIsCheckingStep1(false);
      }
    }

    // Step 2 Validation: Full Name, City, Age
    if (currentStep === 2) {
      if (!fullName.trim()) {
        alert('لطفاً نام و نام خانوادگی خود را وارد فرمایید.');
        return;
      }
      if (!city.trim()) {
        alert('لطفاً شهر محل سکونت خود را وارد فرمایید.');
        return;
      }
      const parsed = parsePersianNumber(age);
      if (!parsed || parsed < 16 || parsed > 99) {
        alert('لطفاً سن معتبر خود را وارد فرمایید (حداقل ۱۶ سال).');
        return;
      }
      const cleanEmail = toEnglishDigits(email).trim().toLowerCase();
      if (
        cleanEmail &&
        (cleanEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail))
      ) {
        const msg = 'فرمت ایمیل وارد شده معتبر نیست (مثال: name@gmail.com).';
        setEmailError(msg);
        alert(msg);
        return;
      }
      setEmailError(null);
    }

    if (currentStep < 5) {
      setCurrentStep((prev) => prev + 1);
      window.scrollTo({ top: 120, behavior: 'smooth' });
    }
  };

  const goToPrevStep = () => {
    if (currentStep > 1) {
      setCurrentStep((prev) => prev - 1);
      window.scrollTo({ top: 120, behavior: 'smooth' });
    }
  };

  // Final Registration Submission
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!agreeId || !agreeEthic || !agreeTerms) {
      alert('لطفاً تمامی تاییده‌ها و شرایط امنیتی هم‌بام را تایید فرمایید.');
      return;
    }

    setIsSubmitting(true);

    const houseRules: string[] = [];
    if (rulePet) houseRules.push('ورود حیوان خانگی ممنوع است');
    if (ruleSmoking) houseRules.push('استعمال دخانیات داخل خانه ممنوع است');
    if (ruleCurfew) houseRules.push('محدوده ساعت رفت‌وآمد (ورود قبل از ۱۱ شب)');
    if (customRule.trim()) houseRules.push(customRule.trim());

    const parsedAge = parsePersianNumber(age);
    const parsedMaxGuests = parsePersianNumber(maxGuests);
    const parsedTargetGuests = parsePersianNumber(targetGuests);

    const isHostCapable = selectedRole === 'both' || selectedRole === 'host';
    const cleanEmail = toEnglishDigits(email).trim().toLowerCase();

    const res = await register({
      full_name: fullName.trim(),
      username: username.trim().toLowerCase(),
      password: password.trim(),
      phone: phone.trim(),
      email: cleanEmail || undefined,
      instagram: instagram.trim() || undefined,
      city: city.trim(),
      age: parsedAge,
      job_education: jobEducation.trim() || undefined,
      avatar_url: avatarPreview || DEFAULT_AVATAR,
      can_host: isHostCapable,
      role: selectedRole,
      hosting_status: isHostCapable ? 'ready_for_hosting' : 'not_hosting',
      max_guests: isHostCapable ? parsedMaxGuests || 2 : undefined,
      guest_preference: isHostCapable ? guestPreference : undefined,
      sleeping_arrangement: isHostCapable ? sleepingArrangement : undefined,
      amenities: isHostCapable && selectedAmenities.length > 0 ? selectedAmenities : undefined,
      neighborhood_name: isHostCapable && neighborhoodName.trim() ? neighborhoodName.trim() : undefined,
      home_description: isHostCapable && homeDescription.trim() ? homeDescription.trim() : undefined,
      home_photos: isHostCapable && homePhotos.length > 0 ? homePhotos : undefined,
      house_rules: isHostCapable ? houseRules : [],
      target_destination: targetDestination.trim() || undefined,
      target_travel_dates: targetDates.trim() || undefined,
      target_guests_count: parsedTargetGuests || 1,
      bio_headline: bioHeadline.trim()
        ? bioHeadline.trim()
        : aboutMe.trim()
        ? aboutMe.trim().slice(0, 70)
        : selectedRole === 'traveler' && targetDestination
        ? `مشتاق سفر به ${targetDestination} و آشنایی با میزبانان محلی`
        : isHostCapable
        ? `مشتاق میزبانی صمیمانه در ${city || 'شهر من'}`
        : 'علاقه‌مند به سفر و آشنایی با فرهنگ و مردم شهرهای مختلف',
      about_me: aboutMe.trim() || (targetDestination ? `قصد دارم به ${targetDestination} سفر کنم و خوشحال می‌شوم با میزبانان محلی آشنا شوم.` : ''),
      interests: selectedInterests.length > 0 ? selectedInterests : ['سفر و ماجراجویی', 'عکاسی'],
      languages: selectedLanguages.length > 0 ? selectedLanguages : ['فارسی (مادری)'],
      agreed_to_provide_id: agreeId,
      agreed_to_respect_house_rules: agreeEthic,
      agreed_to_hamja_terms: agreeTerms,
    });

    setIsSubmitting(false);

    if (!res.success) {
      alert(res.error || 'خطا در ثبت‌نام. لطفاً دوباره تلاش فرمایید.');
      return;
    }

    setSuccessMessage(`خوش آمدید، ${fullName}! حساب کاربری شما با موفقیت ایجاد شد.`);

    setTimeout(() => {
      router.push('/profile');
    }, 1200);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setIsSubmitting(true);

    const cleanId = toEnglishDigits(loginIdentifier).trim();
    const cleanPass = toEnglishDigits(loginPassword).trim();

    const res = await login(cleanId, cleanPass);
    setIsSubmitting(false);

    if (!res.success) {
      setLoginError(res.error || 'اطلاعات ورود نادرست است.');
    } else {
      setSuccessMessage('با موفقیت وارد شدید! در حال انتقال...');
      setTimeout(() => {
        router.push('/profile');
      }, 1000);
    }
  };

  const stepMeta = [
    { num: 1, title: 'قدم اول: ایجاد حساب کاربری', sub: 'نام کاربری، رمز عبور و شماره همراه' },
    { num: 2, title: 'قدم دوم: مشخصات فردی', sub: 'نام، سن، شهر و عکس پروفایل' },
    { num: 3, title: 'قدم سوم: نقش شما در هم‌بام', sub: 'میزبان، مسافر یا میزبانی متقابل' },
    { num: 4, title: 'قدم چهارم: روحیات و علایق', sub: 'برای پیدا کردن دوستان هم‌سلیقه' },
    { num: 5, title: 'قدم پنجم: پیمان اعتماد و امنیت', sub: 'اصول و خط قرمز جامعه هم‌بام' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F9F8F6]">
      <Navbar />

      <main className="flex-1 max-w-xl w-full mx-auto px-4 sm:px-6 py-8 text-right">
        {/* Toggle between Register and Login */}
        <div className="flex items-center justify-center gap-3 mb-6">
          <div className="bg-white p-1 rounded-2xl border border-[#EADFD5] shadow-xs flex items-center">
            <button
              type="button"
              onClick={() => setActiveTab('register')}
              className={`px-5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                activeTab === 'register'
                  ? 'bg-[#C25E38] text-white shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              ثبت‌نام گام‌به‌گام
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('login')}
              className={`px-5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                activeTab === 'login'
                  ? 'bg-[#C25E38] text-white shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              ورود به حساب
            </button>
          </div>
        </div>

        {/* ============================================================== */}
        {/* TAB 1: LOGIN FORM                                              */}
        {/* ============================================================== */}
        {activeTab === 'login' && (
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#EADFD5] shadow-sm space-y-6 animate-fade-in">
            <div className="text-center space-y-1.5">
              <div className="w-12 h-12 rounded-2xl bg-[#C25E38]/10 text-[#C25E38] flex items-center justify-center mx-auto">
                <LogIn className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-black text-gray-800">ورود به حساب کاربری هم‌بام</h2>
              <p className="text-xs text-gray-500">
                نام کاربری یا شماره موبایل و رمز عبور خود را وارد کنید.
              </p>
            </div>

            {loginError && (
              <div className="p-3 bg-rose-50 text-rose-700 border border-rose-200 rounded-xl text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{loginError}</span>
              </div>
            )}

            {successMessage && (
              <div className="p-3 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{successMessage}</span>
              </div>
            )}

            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  نام کاربری یا شماره موبایل
                </label>
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={loginIdentifier}
                  onChange={(e) => setLoginIdentifier(toEnglishDigits(e.target.value))}
                  placeholder="sara_m یا 09123456789"
                  className="w-full px-3.5 py-2.5 text-xs bg-[#FAF7F4] border border-[#EADFD5] rounded-xl outline-none focus:border-[#C25E38] font-mono text-gray-800"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  رمز عبور
                </label>
                <div className="relative">
                  <input
                    type={showLoginPassword ? 'text' : 'password'}
                    required
                    dir="ltr"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(toEnglishDigits(e.target.value))}
                    placeholder="••••••••"
                    className="w-full pl-3.5 pr-10 py-2.5 text-xs bg-[#FAF7F4] border border-[#EADFD5] rounded-xl outline-none focus:border-[#C25E38] font-mono text-gray-800"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword((prev) => !prev)}
                    aria-label={showLoginPassword ? 'مخفی کردن رمز عبور ورود' : 'نمایش رمز عبور ورود'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-700 transition-colors"
                  >
                    {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 bg-[#C25E38] hover:bg-[#A84E2D] text-white font-bold rounded-2xl shadow transition-all text-xs"
              >
                {isSubmitting ? 'در حال بررسی...' : 'ورود به حساب کاربری'}
              </button>
            </form>

            <div className="pt-3 border-t border-gray-100 text-center text-xs text-gray-500">
              هنوز حساب کاربری ندارید؟{' '}
              <button
                type="button"
                onClick={() => setActiveTab('register')}
                className="text-[#C25E38] font-bold hover:underline"
              >
                همین الان ثبت‌نام کنید
              </button>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 2: STEP-BY-STEP REGISTRATION WIZARD                        */}
        {/* ============================================================== */}
        {activeTab === 'register' && (
          <div className="bg-white rounded-3xl border border-[#EADFD5] shadow-sm overflow-hidden animate-fade-in flex flex-col">
            
            {/* Header with Segmented Progress Bar */}
            <div className="bg-gradient-to-b from-[#FAF7F4] to-white p-5 border-b border-[#EADFD5]/60">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-[#FAF5EE] border border-[#E8DED1] p-0.5 flex items-center justify-center shadow-xs shrink-0">
                    <img
                      src="/images/logo-icon.png"
                      alt="هم‌بام"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div>
                    <h2 className="text-xs font-black text-gray-900">عضویت در جامعه هم‌بام</h2>
                    <p className="text-[11px] text-gray-500">میزبانی صمیمانه و سفر دوستانه</p>
                  </div>
                </div>

                <div className="text-xs font-bold text-[#1E5647] bg-[#E8F3EE] px-2.5 py-0.5 rounded-full border border-[#1E5647]/15">
                  گام {toPersianDigits(currentStep)} از ۵
                </div>
              </div>

              {/* 5-Segment Progress Bar */}
              <div className="grid grid-cols-5 gap-1.5">
                {[1, 2, 3, 4, 5].map((s) => (
                  <div
                    key={s}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      s <= currentStep ? 'bg-[#C25E38]' : 'bg-gray-200'
                    }`}
                  />
                ))}
              </div>

              <div className="mt-2.5 flex items-center justify-between">
                <span className="text-xs font-black text-gray-800">
                  {stepMeta[currentStep - 1].title}
                </span>
                <span className="text-[11px] text-gray-500 font-medium">
                  {stepMeta[currentStep - 1].sub}
                </span>
              </div>
            </div>

            {/* Wizard Body Form */}
            <form onSubmit={handleRegisterSubmit} className="p-5 sm:p-6 space-y-5">
              
              {successMessage && (
                <div className="p-3 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{successMessage}</span>
                </div>
              )}

              {/* -------------------------------------------------------- */}
              {/* STEP 1: CREDENTIALS & MANDATORY PHONE                    */}
              {/* -------------------------------------------------------- */}
              {currentStep === 1 && (
                <div className="space-y-4 animate-fade-in">
                  <div className="p-3 bg-[#FAF7F4] rounded-2xl border border-[#EADFD5] text-right space-y-1">
                    <span className="text-xs font-black text-[#C25E38] block flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#C25E38]" />
                      <span>حساب کاربری خود را بسازید</span>
                    </span>
                    <p className="text-[11px] text-gray-500 leading-relaxed">
                      با این نام کاربری و رمز عبور می‌توانید در هر زمان از هر مرورگر یا تلفن همراه وارد حساب خود شوید.
                    </p>
                  </div>

                  {/* Username */}
                  <div>
                    <label className="block text-xs font-bold text-gray-800 mb-1 flex items-center justify-between">
                      <span>نام کاربری (آیدی یکتا) <span className="text-red-500">*</span></span>
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        required
                        dir="ltr"
                        value={username}
                        onChange={(e) => handleUsernameChange(e.target.value)}
                        placeholder="sara_1405"
                        className={`w-full pl-3 pr-7 py-2.5 bg-[#FAF7F4] border rounded-xl text-xs font-mono font-bold text-gray-800 outline-none transition-all ${
                          usernameError
                            ? 'border-red-300 focus:border-red-500 bg-red-50/30'
                            : 'border-[#EADFD5] focus:border-[#C25E38] focus:bg-white'
                        }`}
                      />
                      <span className="absolute right-2.5 top-2.5 text-xs text-gray-400 font-bold">@</span>
                    </div>
                    {usernameError ? (
                      <span className="text-[10px] text-red-500 mt-1 block font-semibold">{usernameError}</span>
                    ) : (
                      <span className="text-[10px] text-gray-400 mt-1 block">فقط حروف انگلیسی، اعداد و خط تیره (_)</span>
                    )}
                  </div>

                  {/* Password */}
                  <div>
                    <label className="block text-xs font-bold text-gray-800 mb-1 flex items-center justify-between">
                      <span>رمز عبور <span className="text-red-500">*</span></span>
                      <span className="text-[10px] text-gray-400">حداقل ۴ کاراکتر</span>
                    </label>
                    <div className="relative">
                      <input
                        type={showRegisterPassword ? 'text' : 'password'}
                        required
                        dir="ltr"
                        value={password}
                        onChange={(e) => handlePasswordChange(e.target.value)}
                        placeholder="••••••••"
                        className="w-full pl-3.5 pr-10 py-2.5 bg-[#FAF7F4] border border-[#EADFD5] rounded-xl text-xs font-mono font-bold text-gray-800 outline-none focus:border-[#C25E38] focus:bg-white transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegisterPassword((prev) => !prev)}
                        aria-label={showRegisterPassword ? 'مخفی کردن رمز عبور ثبت‌نام' : 'نمایش رمز عبور ثبت‌نام'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-700 transition-colors"
                      >
                        {showRegisterPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Mandatory Phone */}
                  <div>
                    <label className="block text-xs font-bold text-gray-800 mb-1 flex items-center justify-between">
                      <span>شماره همراه <span className="text-red-500">*</span></span>
                      <span className="text-[10px] text-[#C25E38] font-bold">جهت هماهنگی و احراز هویت</span>
                    </label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={11}
                      required
                      dir="ltr"
                      value={phone}
                      onChange={(e) => handlePhoneChange(e.target.value)}
                      placeholder="09123456789"
                      className={`w-full px-3.5 py-2.5 bg-[#FAF7F4] border rounded-xl text-xs font-mono font-bold text-gray-800 outline-none transition-all ${
                        phoneError
                          ? 'border-red-300 focus:border-red-500 bg-red-50/30'
                          : 'border-[#EADFD5] focus:border-[#C25E38] focus:bg-white'
                      }`}
                    />
                    {isCheckingPhone && !phoneError && (
                      <span className="text-[10px] text-[#C25E38] mt-1 block font-medium">
                        در حال بررسی شماره موبایل...
                      </span>
                    )}
                    {phoneError && (
                      <div className="mt-1 space-y-1">
                        <span className="text-[10px] text-red-600 block font-semibold">{phoneError}</span>
                        {phoneDuplicate && (
                          <button
                            type="button"
                            onClick={() => {
                              setLoginIdentifier(phone);
                              setLoginError(null);
                              setActiveTab('login');
                            }}
                            className="text-[11px] font-bold text-[#C25E38] hover:underline inline-flex items-center gap-1"
                          >
                            <LogIn className="w-3 h-3" />
                            <span>ورود به حساب کاربری با همین شماره</span>
                          </button>
                        )}
                      </div>
                    )}
                    <span className="text-[10px] text-gray-500 mt-1 block">
                      شماره تماس شما فقط پس از تأیید دوطرفه میزبانی، با میزبان/مهمان به اشتراک گذاشته می‌شود.
                    </span>
                  </div>
                </div>
              )}

              {/* -------------------------------------------------------- */}
              {/* STEP 2: PERSONAL PROFILE                                 */}
              {/* -------------------------------------------------------- */}
              {currentStep === 2 && (
                <div className="space-y-4 animate-fade-in">
                  
                  {/* Avatar Picker */}
                  <div className="flex items-center gap-4 bg-[#FBF4F0]/60 p-3 rounded-2xl border border-[#C25E38]/15">
                    <input
                      type="file"
                      ref={avatarInputRef}
                      accept="image/*"
                      className="hidden"
                      onChange={handleAvatarChange}
                    />

                    <div
                      onClick={() => avatarInputRef.current?.click()}
                      className="relative w-14 h-14 rounded-2xl bg-[#FAF7F4] border-2 border-dashed border-[#C25E38]/40 flex items-center justify-center shadow-xs cursor-pointer hover:border-[#C25E38] transition-all overflow-hidden shrink-0 group"
                      title="انتخاب عکس پروفایل"
                    >
                      {avatarPreview ? (
                        <img src={avatarPreview} alt="عکس پروفایل" className="w-full h-full object-cover" />
                      ) : (
                        <div className="relative w-full h-full flex items-center justify-center">
                          <img src={DEFAULT_AVATAR} alt="آیکون پیش‌فرض پروفایل" className="w-full h-full object-cover opacity-90 group-hover:opacity-100 transition-opacity" />
                          <div className="absolute inset-0 bg-black/20 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                            <Camera className="w-4 h-4 text-white drop-shadow" />
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="space-y-1">
                      <span className="text-xs font-bold text-gray-800 block">عکس چهره شما (اختیاری)</span>
                      <p className="text-[11px] text-gray-500 leading-relaxed">
                        داشتن عکس واقعی اعتماد اعضای جامعه هم‌بام را چند برابر می‌کند.
                      </p>
                      <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1 font-semibold leading-relaxed">
                        لطفاً عکسی با رعایت شئونات اسلامی (پوشش مناسب و داشتن روسری برای بانوان) انتخاب کنید.
                      </p>
                    </div>
                  </div>

                  {/* Full Name */}
                  <div>
                    <label className="block text-xs font-bold text-gray-800 mb-1">
                      نام و نام خانوادگی <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="مثال: سارا محمدی، علی رضایی..."
                      className="w-full px-3.5 py-2.5 bg-[#FAF7F4] border border-[#EADFD5] rounded-xl text-xs font-medium text-gray-800 outline-none focus:border-[#C25E38] focus:bg-white transition-all"
                    />
                  </div>

                  {/* City & Age */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-gray-800 mb-1">
                        شهر محل سکونت <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="مثال: شیراز، تهران..."
                        className="w-full px-3.5 py-2.5 bg-[#FAF7F4] border border-[#EADFD5] rounded-xl text-xs font-medium text-gray-800 outline-none focus:border-[#C25E38] focus:bg-white transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-gray-800 mb-1 flex items-center justify-between">
                        <span>سن <span className="text-red-500">*</span></span>
                        <span className="text-[10px] text-emerald-600">انگلیسی خودکار</span>
                      </label>
                      <input
                        type="text"
                        required
                        dir="ltr"
                        value={age}
                        onChange={(e) => handleAgeChange(e.target.value)}
                        placeholder="مثال: 28"
                        className="w-full px-3.5 py-2.5 bg-[#FAF7F4] border border-[#EADFD5] rounded-xl text-xs font-mono font-bold text-gray-800 outline-none focus:border-[#C25E38] focus:bg-white transition-all"
                      />
                    </div>
                  </div>

                  {/* Job & Instagram */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-gray-800 mb-1">
                        شغل یا تحصیلات
                      </label>
                      <input
                        type="text"
                        value={jobEducation}
                        onChange={(e) => setJobEducation(e.target.value)}
                        placeholder="مثال: معمار، دانشجو..."
                        className="w-full px-3.5 py-2.5 bg-[#FAF7F4] border border-[#EADFD5] rounded-xl text-xs text-gray-800 outline-none focus:border-[#C25E38] focus:bg-white transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-gray-800 mb-1">
                        آیدی اینستاگرام (اختیاری)
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={instagram}
                        onChange={(e) => setInstagram(e.target.value)}
                        placeholder="sara_art"
                        className="w-full px-3.5 py-2.5 bg-[#FAF7F4] border border-[#EADFD5] rounded-xl text-xs font-mono text-gray-800 outline-none focus:border-[#C25E38] focus:bg-white transition-all"
                      />
                    </div>
                  </div>

                  {/* Optional Email for off-site notifications */}
                  <div>
                    <label className="block text-xs font-bold text-gray-800 mb-1 flex items-center justify-between">
                      <span>ایمیل (اختیاری - برای اطلاع‌رسانی درخواست‌ها)</span>
                      <span className="text-[10px] text-[#1E5647] font-semibold">پیشنهادی</span>
                    </label>
                    <input
                      type="email"
                      dir="ltr"
                      value={email}
                      onChange={(e) => {
                        setEmail(toEnglishDigits(e.target.value));
                        if (emailError) setEmailError(null);
                      }}
                      placeholder="name@gmail.com"
                      className={`w-full px-3.5 py-2.5 bg-[#FAF7F4] border rounded-xl text-xs font-mono text-gray-800 outline-none transition-all ${
                        emailError
                          ? 'border-red-300 focus:border-red-500 bg-red-50/30'
                          : 'border-[#EADFD5] focus:border-[#C25E38] focus:bg-white'
                      }`}
                    />
                    {emailError ? (
                      <span className="text-[10px] text-red-600 mt-1 block font-semibold">{emailError}</span>
                    ) : (
                      <span className="text-[10px] text-gray-500 mt-1 block">
                        برای اطلاع از درخواست‌های جدید و تأیید هویت (برای دیگران نمایش داده نمی‌شود).
                      </span>
                    )}
                  </div>

                </div>
              )}

              {/* -------------------------------------------------------- */}
              {/* STEP 3: ROLE & HOSTING/TRAVEL PREFERENCES                */}
              {/* -------------------------------------------------------- */}
              {currentStep === 3 && (
                <div className="space-y-4 animate-fade-in">
                  <p className="text-xs text-gray-600 leading-relaxed">
                    دوست دارید چطور در جامعه هم‌بام مشارکت کنید؟ (همیشه بعداً می‌توانید این وضعیت را تغییر دهید):
                  </p>

                  {/* 3 Role Choice Cards */}
                  <div className="grid grid-cols-1 gap-2.5">
                    {/* Role 1: Both */}
                    <div
                      onClick={() => setSelectedRole('both')}
                      className={`p-3.5 rounded-2xl border-2 cursor-pointer transition-all flex items-center justify-between ${
                        selectedRole === 'both'
                          ? 'border-[#C25E38] bg-[#FBF4F0]'
                          : 'border-gray-200 bg-white hover:border-gray-300'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#C25E38]/10 text-[#C25E38] flex items-center justify-center font-bold text-lg shrink-0">
                          <HeartHandshake className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-black text-gray-900">میزبانی متقابل (پیشنهادی)</span>
                            <span className="text-[10px] font-bold text-white bg-[#C25E38] px-1.5 py-0.5 rounded-md">محبوب</span>
                          </div>
                          <span className="text-[11px] text-gray-600 block mt-0.5">هم در شهرم میزبان می‌شوم، هم در سفرهایم مهمان دوستان</span>
                        </div>
                      </div>
                      <div
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center text-white text-[10px] ${
                          selectedRole === 'both' ? 'border-[#C25E38] bg-[#C25E38]' : 'border-gray-300'
                        }`}
                      >
                        {selectedRole === 'both' && <Check className="w-3.5 h-3.5" />}
                      </div>
                    </div>

                    {/* Role 2: Host Only */}
                    <div
                      onClick={() => setSelectedRole('host')}
                      className={`p-3.5 rounded-2xl border-2 cursor-pointer transition-all flex items-center justify-between ${
                        selectedRole === 'host'
                          ? 'border-[#1E5647] bg-[#E8F3EE]'
                          : 'border-gray-200 bg-white hover:border-gray-300'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#1E5647]/10 text-[#1E5647] flex items-center justify-center font-bold text-lg shrink-0">
                          <Home className="w-5 h-5" />
                        </div>
                        <div>
                          <span className="text-xs font-black text-gray-900 block">فقط میزبان هستم</span>
                          <span className="text-[11px] text-gray-600 block mt-0.5">خانه‌ام را به روی مسافران باز می‌کنم، فعلاً قصد سفر ندارم</span>
                        </div>
                      </div>
                      <div
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center text-white text-[10px] ${
                          selectedRole === 'host' ? 'border-[#1E5647] bg-[#1E5647]' : 'border-gray-300'
                        }`}
                      >
                        {selectedRole === 'host' && <Check className="w-3.5 h-3.5" />}
                      </div>
                    </div>

                    {/* Role 3: Traveler Only */}
                    <div
                      onClick={() => setSelectedRole('traveler')}
                      className={`p-3.5 rounded-2xl border-2 cursor-pointer transition-all flex items-center justify-between ${
                        selectedRole === 'traveler'
                          ? 'border-amber-500 bg-amber-50/50'
                          : 'border-gray-200 bg-white hover:border-gray-300'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center font-bold text-lg shrink-0">
                          <Compass className="w-5 h-5" />
                        </div>
                        <div>
                          <span className="text-xs font-black text-gray-900 block">فقط مسافر / مهمان هستم</span>
                          <span className="text-[11px] text-gray-600 block mt-0.5">امکان میزبانی ندارم، اما مشتاقم در سفرها مهمان شوم</span>
                        </div>
                      </div>
                      <div
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center text-white text-[10px] ${
                          selectedRole === 'traveler' ? 'border-amber-500 bg-amber-500' : 'border-gray-300'
                        }`}
                      >
                        {selectedRole === 'traveler' && <Check className="w-3.5 h-3.5" />}
                      </div>
                    </div>
                  </div>

                  {/* Host specific details */}
                  {canHost && (
                    <div className="bg-[#FAF7F4] p-4 rounded-2xl border border-[#EADFD5] space-y-3">
                      <span className="text-xs font-black text-gray-800 block border-b border-[#EADFD5] pb-2">
                        شرایط پذیرش در خانه شما:
                      </span>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold text-gray-700 mb-1">ظرفیت مهمان</label>
                          <select
                            value={maxGuests}
                            onChange={(e) => setMaxGuests(e.target.value)}
                            className="w-full px-3 py-2 bg-white border border-[#EADFD5] rounded-xl text-xs font-medium text-gray-800 outline-none"
                          >
                            <option value="1">۱ نفر</option>
                            <option value="2">۲ نفر</option>
                            <option value="3">۳ نفر</option>
                            <option value="4">۴ نفر یا بیشتر</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-gray-700 mb-1">نحوه استقرار</label>
                          <select
                            value={sleepingArrangement}
                            onChange={(e) => setSleepingArrangement(e.target.value as SleepingArrangement)}
                            className="w-full px-3 py-2 bg-white border border-[#EADFD5] rounded-xl text-xs font-medium text-gray-800 outline-none"
                          >
                            <option value="private_with_bed">اتاق اختصاصی با تخت</option>
                            <option value="private_without_bed">اتاق اختصاصی بدون تخت (سنتی)</option>
                            <option value="shared_space">فضای مشترک (سالن / کاناپه)</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-gray-700 mb-1.5">اولویت پذیرش مهمان</label>
                        <div className="grid grid-cols-3 gap-2">
                          {[
                            { id: 'any', label: 'هرکسی' },
                            { id: 'females_only', label: 'فقط خانم‌ها' },
                            { id: 'couples_families', label: 'خانواده / زوج' },
                          ].map((pref) => (
                            <button
                              key={pref.id}
                              type="button"
                              onClick={() => setGuestPreference(pref.id as GuestPreference)}
                              className={`py-1.5 px-2 rounded-xl text-[11px] font-bold transition-all ${
                                guestPreference === pref.id
                                  ? 'bg-[#C25E38] text-white shadow-xs'
                                  : 'bg-white border border-gray-200 text-gray-700 hover:border-gray-300'
                              }`}
                            >
                              {pref.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* House Rules Checkboxes */}
                      <div className="pt-2 border-t border-[#EADFD5] space-y-2">
                        <span className="block text-[11px] font-bold text-gray-800">قوانین خاص خانه شما:</span>
                        <div className="space-y-1.5">
                          <label className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={rulePet}
                              onChange={(e) => setRulePet(e.target.checked)}
                              className="w-3.5 h-3.5 rounded text-[#C25E38] accent-[#C25E38]"
                            />
                            <span>ورود حیوان خانگی ممنوع است</span>
                          </label>
                          <label className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={ruleSmoking}
                              onChange={(e) => setRuleSmoking(e.target.checked)}
                              className="w-3.5 h-3.5 rounded text-[#C25E38] accent-[#C25E38]"
                            />
                            <span>استعمال دخانیات داخل خانه ممنوع است</span>
                          </label>
                          <label className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={ruleCurfew}
                              onChange={(e) => setRuleCurfew(e.target.checked)}
                              className="w-3.5 h-3.5 rounded text-[#C25E38] accent-[#C25E38]"
                            />
                            <span>محدوده ساعت رفت‌وآمد (ورود قبل از ۱۱ شب)</span>
                          </label>
                        </div>
                      </div>

                      {/* Optional Home & Amenities Section */}
                      <div className="pt-3 border-t border-[#EADFD5] space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="block text-[11px] font-black text-gray-800">
                            امکانات و جزئیات خانه (اختیاری):
                          </span>
                          <span className="text-[10px] text-gray-500 bg-white px-2 py-0.5 rounded-md border border-gray-200">
                            اختیاری
                          </span>
                        </div>

                        {/* Amenities Chips Multi-Select */}
                        <div>
                          <label className="block text-[10px] font-bold text-gray-600 mb-1.5">
                            امکانات موجود در اقامتگاه:
                          </label>
                          <div className="flex flex-wrap gap-1.5">
                            {AVAILABLE_AMENITIES.map((item) => {
                              const isSelected = selectedAmenities.includes(item);
                              return (
                                <button
                                  key={item}
                                  type="button"
                                  onClick={() => toggleAmenity(item)}
                                  className={`px-2.5 py-1 rounded-xl text-[11px] font-medium transition-all border ${
                                    isSelected
                                      ? 'bg-[#1E5647] text-white border-[#1E5647] shadow-xs'
                                      : 'bg-white text-gray-700 border-gray-200 hover:border-gray-300'
                                  }`}
                                >
                                  {isSelected ? `✓ ${item}` : `+ ${item}`}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Neighborhood name */}
                        <div>
                          <label className="block text-[10px] font-bold text-gray-600 mb-1">
                            نام محله یا منطقه خانه (اختیاری)
                          </label>
                          <input
                            type="text"
                            value={neighborhoodName}
                            onChange={(e) => setNeighborhoodName(e.target.value)}
                            placeholder="مثال: محله جلفا، نزدیک به مرکز شهر، منطقه آرام و دنج..."
                            className="w-full px-3 py-2 bg-white border border-[#EADFD5] rounded-xl text-xs font-medium text-gray-800 outline-none focus:border-[#C25E38]"
                          />
                        </div>

                        {/* Home description */}
                        <div>
                          <label className="block text-[10px] font-bold text-gray-600 mb-1">
                            توضیح کوتاه درباره فضای خانه (اختیاری)
                          </label>
                          <textarea
                            rows={2}
                            value={homeDescription}
                            onChange={(e) => setHomeDescription(e.target.value)}
                            placeholder="توضیحاتی درباره حال‌وهوای خانه، نورگیر بودن، آرامش یا دسترسی اتاق..."
                            className="w-full px-3 py-2 bg-white border border-[#EADFD5] rounded-xl text-xs text-gray-800 outline-none focus:border-[#C25E38] resize-none"
                          />
                        </div>

                        {/* Home Photos Upload (Optional, max 2) */}
                        <div>
                          <label className="block text-[10px] font-bold text-gray-600 mb-1">
                            تصاویر فضای خانه یا اتاق مهمان (اختیاری - حداکثر ۲ تصویر)
                          </label>
                          <div className="flex flex-wrap items-center gap-3">
                            {homePhotos.length < 2 && (
                              <label className="px-3.5 py-2 bg-white hover:bg-gray-50 border border-dashed border-[#C25E38] text-[#C25E38] text-xs font-bold rounded-xl cursor-pointer transition-colors inline-flex items-center gap-1.5 shadow-xs">
                                <Camera className="w-3.5 h-3.5" />
                                <span>انتخاب تصویر خانه</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  multiple
                                  onChange={handleHomePhotosUpload}
                                  className="hidden"
                                />
                              </label>
                            )}

                            {homePhotos.map((photo, idx) => (
                              <div key={idx} className="relative w-12 h-12 rounded-xl overflow-hidden border border-gray-200 shadow-xs">
                                <img src={photo} alt={`خانه ${idx + 1}`} className="w-full h-full object-cover" />
                                <button
                                  type="button"
                                  onClick={() => removeHomePhoto(idx)}
                                  className="absolute top-0.5 right-0.5 w-4 h-4 bg-red-600 text-white rounded-full flex items-center justify-center text-[10px] font-bold"
                                  title="حذف تصویر"
                                >
                                  ×
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Traveler specific details */}
                  {!canHost && (
                    <div className="bg-[#FAF7F4] p-4 rounded-2xl border border-[#EADFD5] space-y-3">
                      <span className="text-xs font-black text-gray-800 block border-b border-[#EADFD5] pb-2">
                        برنامه و مشخصات سفر شما:
                      </span>
                      <div>
                        <label className="block text-[11px] font-bold text-gray-700 mb-1">
                          مقصد بعدی که قصد سفر دارید
                        </label>
                        <input
                          type="text"
                          value={targetDestination}
                          onChange={(e) => setTargetDestination(e.target.value)}
                          placeholder="مثال: یزد، قشم، رشت، چابهار..."
                          className="w-full px-3 py-2 bg-white border border-[#EADFD5] rounded-xl text-xs font-medium text-gray-800 outline-none"
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold text-gray-700 mb-1">
                            زمان احتمالی سفر
                          </label>
                          <input
                            type="text"
                            value={targetDates}
                            onChange={(e) => setTargetDates(e.target.value)}
                            placeholder="مثال: نوروز ۱۴۰۵ یا اواسط اردیبهشت"
                            className="w-full px-3 py-2 bg-white border border-[#EADFD5] rounded-xl text-xs font-medium text-gray-800 outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-gray-700 mb-1 flex items-center justify-between">
                            <span>تعداد نفرات مسافر (مهمان)</span>
                            <span className="text-[10px] text-gray-400 font-normal">شما + همراهان</span>
                          </label>
                          <select
                            value={targetGuests}
                            onChange={(e) => setTargetGuests(e.target.value)}
                            className="w-full px-3 py-2 bg-white border border-[#EADFD5] rounded-xl text-xs font-bold text-gray-800 outline-none"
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
                </div>
              )}

              {/* -------------------------------------------------------- */}
              {/* STEP 4: BIO, INTERESTS & LANGUAGES                       */}
              {/* -------------------------------------------------------- */}
              {currentStep === 4 && (
                <div className="space-y-4 animate-fade-in">
                  
                  {/* Bio Headline */}
                  <div>
                    <label className="block text-xs font-bold text-gray-800 mb-1">
                      تیتر کوتاه بیوگرافی (یک جمله معرفی جذاب)
                    </label>
                    <input
                      type="text"
                      value={bioHeadline}
                      onChange={(e) => setBioHeadline(e.target.value)}
                      placeholder="مثال: عاشق عکاسی از بناهای تاریخی و پیاده‌روی در طبیعت"
                      className="w-full px-3.5 py-2.5 bg-[#FAF7F4] border border-[#EADFD5] rounded-xl text-xs text-gray-800 outline-none focus:border-[#C25E38] focus:bg-white transition-all"
                    />
                  </div>

                  {/* About Me */}
                  <div>
                    <label className="block text-xs font-bold text-gray-800 mb-1">
                      درباره من (توضیحات مفصل‌تر)
                    </label>
                    <textarea
                      rows={3}
                      value={aboutMe}
                      onChange={(e) => setAboutMe(e.target.value)}
                      placeholder="چند خط درباره سبک زندگی، تجربیات سفر یا میزبانی..."
                      className="w-full p-3 bg-[#FAF7F4] border border-[#EADFD5] rounded-xl text-xs text-gray-800 outline-none focus:border-[#C25E38] focus:bg-white transition-all leading-relaxed"
                    />
                  </div>

                  {/* Interests Pill Tags */}
                  <div>
                    <label className="block text-xs font-bold text-gray-800 mb-1.5 flex items-center justify-between">
                      <span>علاقه‌مندی‌ها (انتخاب سریع):</span>
                      <span className="text-[10px] text-gray-400">روی تگ‌ها کلیک کنید</span>
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {PRESET_INTERESTS.map((tag) => {
                        const isSelected = selectedInterests.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => toggleInterest(tag)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                              isSelected
                                ? 'bg-[#C25E38] text-white border border-[#C25E38] shadow-xs'
                                : 'bg-[#FAF7F4] text-gray-700 border border-[#EADFD5] hover:border-gray-300'
                            }`}
                          >
                            #{tag} {isSelected && '✓'}
                          </button>
                        );
                      })}
                    </div>
                    
                    {/* Add Custom Interest */}
                    <div className="flex items-center gap-2 mt-2">
                      <input
                        type="text"
                        value={customInterest}
                        onChange={(e) => setCustomInterest(e.target.value)}
                        placeholder="افزودن علاقه دیگر..."
                        className="flex-1 px-3 py-1.5 text-xs bg-[#FAF7F4] border border-[#EADFD5] rounded-xl outline-none"
                      />
                      <button
                        type="button"
                        onClick={addCustomInterest}
                        className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-xl"
                      >
                        افزودن
                      </button>
                    </div>
                  </div>

                  {/* Languages */}
                  <div>
                    <label className="block text-xs font-bold text-gray-800 mb-1.5">
                      زبان‌های مسلط:
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {PRESET_LANGUAGES.map((lang) => {
                        const isSelected = selectedLanguages.includes(lang);
                        return (
                          <button
                            key={lang}
                            type="button"
                            onClick={() => toggleLanguage(lang)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                              isSelected
                                ? 'bg-[#1E5647] text-white border border-[#1E5647] shadow-xs'
                                : 'bg-[#FAF7F4] text-gray-700 border border-[#EADFD5] hover:border-gray-300'
                            }`}
                          >
                            {lang} {isSelected && '✓'}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                </div>
              )}

              {/* -------------------------------------------------------- */}
              {/* STEP 5: TRUST & COMMUNITY COMMITMENTS                    */}
              {/* -------------------------------------------------------- */}
              {currentStep === 5 && (
                <div className="space-y-4 animate-fade-in">
                  
                  <div className="p-3.5 bg-[#E8F3EE] rounded-2xl border border-[#1E5647]/20 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#1E5647] text-white flex items-center justify-center font-bold text-lg shrink-0">
                      <ShieldCheck className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="text-xs font-black text-[#1E5647]">پیمان اعتماد جامعه هم‌بام</h4>
                      <p className="text-[11px] text-[#1E5647]/80 leading-relaxed">
                        امنیت، شفافیت و مهمان‌نوازی اصیل ایرانی خط قرمز هم‌بام است.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {/* Agreement 1 */}
                    <label className="flex items-start gap-3 p-3.5 rounded-2xl border border-[#EADFD5] bg-[#FAF7F4] cursor-pointer hover:bg-white transition-all">
                      <input
                        type="checkbox"
                        checked={agreeId}
                        onChange={(e) => setAgreeId(e.target.checked)}
                        className="mt-0.5 w-4 h-4 rounded text-[#C25E38] accent-[#C25E38]"
                      />
                      <div className="space-y-0.5">
                        <span className="text-xs font-bold text-gray-900 block">احراز هویت واقعی</span>
                        <p className="text-[11px] text-gray-500 leading-relaxed">
                          متعهدم جهت ارسال درخواست و پذیرش مهمان، تصویر کارت ملی معتبر خود را در بخش احراز هویت بارگذاری کنم.
                        </p>
                      </div>
                    </label>

                    {/* Agreement 2 */}
                    <label className="flex items-start gap-3 p-3.5 rounded-2xl border border-[#EADFD5] bg-[#FAF7F4] cursor-pointer hover:bg-white transition-all">
                      <input
                        type="checkbox"
                        checked={agreeEthic}
                        onChange={(e) => setAgreeEthic(e.target.checked)}
                        className="mt-0.5 w-4 h-4 rounded text-[#C25E38] accent-[#C25E38]"
                      />
                      <div className="space-y-0.5">
                        <span className="text-xs font-bold text-gray-900 block">احترام به قوانین خانه میزبان</span>
                        <p className="text-[11px] text-gray-500 leading-relaxed">
                          به حریم شخصی، ساعات رفت‌وآمد و مقررات خانه میزبان احترام کامل می‌گذارم.
                        </p>
                      </div>
                    </label>

                    {/* Agreement 3 */}
                    <label className="flex items-start gap-3 p-3.5 rounded-2xl border border-[#EADFD5] bg-[#FAF7F4] cursor-pointer hover:bg-white transition-all">
                      <input
                        type="checkbox"
                        checked={agreeTerms}
                        onChange={(e) => setAgreeTerms(e.target.checked)}
                        className="mt-0.5 w-4 h-4 rounded text-[#C25E38] accent-[#C25E38]"
                      />
                      <div className="space-y-0.5">
                        <span className="text-xs font-bold text-gray-900 block">میزبانی دوستانه و بدون تبادل مالی</span>
                        <p className="text-[11px] text-gray-500 leading-relaxed">
                          هم‌بام یک بستر مالی یا هتل نیست؛ هدف ما گسترش دوستی، اعتماد و میزبانی اصیل در سراسر ایران است.
                        </p>
                      </div>
                    </label>
                  </div>

                  {!agreeId || !agreeEthic || !agreeTerms ? (
                    <div className="p-3 bg-amber-50 rounded-2xl border border-amber-200 text-center">
                      <span className="text-[11px] text-amber-800 font-bold block">
                        جهت تکمیل عضویت، لطفاً هر ۳ گزینه بالا را تأیید فرمایید.
                      </span>
                    </div>
                  ) : null}

                </div>
              )}

              {/* Wizard Bottom Actions */}
              <div className="pt-4 border-t border-gray-100 flex items-center gap-3">
                {currentStep > 1 && (
                  <button
                    type="button"
                    onClick={goToPrevStep}
                    className="py-3 px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-2xl transition-all flex items-center justify-center gap-1.5 shrink-0"
                  >
                    <ArrowRight className="w-4 h-4" />
                    <span>مرحله قبلی</span>
                  </button>
                )}

                {currentStep < 5 ? (
                  <button
                    type="button"
                    disabled={currentStep === 1 && isCheckingStep1}
                    onClick={goToNextStep}
                    className={`flex-1 py-3 px-5 text-white text-xs font-bold rounded-2xl shadow-sm transition-all flex items-center justify-center gap-2 ${
                      currentStep === 1 && isCheckingStep1
                        ? 'bg-[#C25E38]/70 cursor-wait'
                        : 'bg-[#C25E38] hover:bg-[#A84E2D]'
                    }`}
                  >
                    <span>
                      {currentStep === 1 && isCheckingStep1
                        ? 'در حال بررسی اطلاعات...'
                        : currentStep === 1
                        ? 'مرحله بعد: مشخصات فردی'
                        : currentStep === 2
                        ? 'مرحله بعد: نقش در هم‌بام'
                        : currentStep === 3
                        ? 'مرحله بعد: علایق و روحیات'
                        : 'مرحله بعد: قوانین و امنیت'}
                    </span>
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={isSubmitting || !agreeId || !agreeEthic || !agreeTerms}
                    className={`flex-1 py-3 px-5 font-bold rounded-2xl shadow-sm transition-all flex items-center justify-center gap-2 text-xs text-white ${
                      isSubmitting || !agreeId || !agreeEthic || !agreeTerms
                        ? 'bg-gray-400 cursor-not-allowed opacity-60'
                        : 'bg-[#1E5647] hover:bg-[#164337]'
                    }`}
                  >
                    {isSubmitting ? (
                      <span>در حال ذخیره و ایجاد حساب...</span>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>تکمیل عضویت در هم‌بام 🎉</span>
                      </>
                    )}
                  </button>
                )}
              </div>

            </form>

          </div>
        )}

      </main>

      <AvatarCropModal
        imageSrc={cropImageSrc}
        onCancel={() => setCropImageSrc(null)}
        onConfirm={(cropped) => {
          setAvatarPreview(cropped);
          setCropImageSrc(null);
        }}
        confirmLabel="تایید کادر عکس"
      />

      <Footer />
    </div>
  );
}
