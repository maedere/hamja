'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Clock,
  User,
  Phone,
  Camera,
  MapPin,
  Calendar,
  ExternalLink,
  Eye,
  ArrowRight,
  Filter,
  Check,
  X,
  Sparkles,
  AlertTriangle,
  Trash2,
  Lock,
  KeyRound,
  LogOut,
  MessageSquare,
  Star,
  Users,
  RefreshCw,
  Search,
  Home,
  Compass,
  PauseCircle,
  Send,
  Copy,
  CheckCheck,
  Download,
  RotateCcw,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { UserProfile, HostingRequest, RequestStatus } from '@/types/database';
import {
  getAvatarUrl,
  toPersianDigits,
  extractMutualReviews,
  extractReviewInfo,
  extractDeclineReason,
  extractPhoneAndAddress,
  SingleReviewData,
} from '@/lib/persian-utils';
import { getSiteUrl } from '@/lib/seo';

const DEFAULT_OUTREACH_TEMPLATE = `سلام {name} عزیز 🌱
حساب کاربری شما در سایت هم‌بام آماده است و می‌توانید با اطلاعات زیر وارد شوید:

🌐 لینک ورود به سایت:
{login_url}

👤 نام کاربری: {username}
🔑 رمز عبور: {password}

پس از ورود می‌توانید اطلاعات پروفایل خود را ببینید یا تکمیل کنید. خوشحال می‌شویم در هم‌بام همراه‌مان باشید 🤍`;

function formatTelegramPhoneUrl(phone?: string): string | null {
  if (!phone) return null;
  const ascii = phone
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[^0-9+]/g, '');

  if (!ascii) return null;
  let normalized = ascii;
  if (normalized.startsWith('0098')) {
    normalized = `+98${normalized.slice(4)}`;
  } else if (normalized.startsWith('+98')) {
    normalized = normalized;
  } else if (normalized.startsWith('98') && normalized.length >= 12) {
    normalized = `+${normalized}`;
  } else if (normalized.startsWith('0')) {
    normalized = `+98${normalized.slice(1)}`;
  } else if (normalized.startsWith('9') && normalized.length === 10) {
    normalized = `+98${normalized}`;
  } else if (!normalized.startsWith('+')) {
    normalized = `+${normalized}`;
  }

  return `https://t.me/${normalized}`;
}

export default function AdminPage() {
  const { usersList, approveUser, rejectUser, switchUser, currentUser, deleteSingleUser, clearAllUsers, refreshUsers } = useAuth();

  // Admin Authentication State
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(false);
  const [adminUsername, setAdminUsername] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);

  // Admin Section & Requests State
  const [activeSection, setActiveSection] = useState<'users' | 'requests' | 'outreach'>('users');
  const [requestsList, setRequestsList] = useState<HostingRequest[]>([]);
  const [isLoadingRequests, setIsLoadingRequests] = useState<boolean>(false);
  const [requestStatusFilter, setRequestStatusFilter] = useState<'all' | RequestStatus>('all');
  const [requestSearch, setRequestSearch] = useState('');

  // Telegram Outreach State
  const [outreachTemplate, setOutreachTemplate] = useState<string>(DEFAULT_OUTREACH_TEMPLATE);
  const [outreachSearch, setOutreachSearch] = useState('');
  const [outreachStatusFilter, setOutreachStatusFilter] = useState<'all' | 'unsent' | 'sent'>('all');
  const [sentUserIds, setSentUserIds] = useState<Record<string, boolean>>({});
  const [copiedUserId, setCopiedUserId] = useState<string | null>(null);

  const fetchRequests = async () => {
    setIsLoadingRequests(true);
    try {
      if (typeof window !== 'undefined' && typeof window.fetch === 'function') {
        const res = await fetch('/api/requests', { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (data.success && Array.isArray(data.requests)) {
            setRequestsList(data.requests);
          }
        }
      }
    } catch (e) {
      // ignore fetch error
    } finally {
      setIsLoadingRequests(false);
    }
  };

  useEffect(() => {
    refreshUsers();
    fetchRequests();
  }, [refreshUsers]);

  useEffect(() => {
    try {
      if (typeof window !== 'undefined') {
        const stored = sessionStorage.getItem('hamja_admin_auth');
        if (stored === 'true') {
          setIsAdminAuthenticated(true);
        }
        const savedSent = localStorage.getItem('hamja_admin_telegram_sent_v1');
        if (savedSent) {
          setSentUserIds(JSON.parse(savedSent));
        }
      }
    } catch (e) {
      // ignore
    }
  }, []);

  const handleAdminLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (adminUsername.trim() === 'admin' && adminPassword === 'hamja_admin_1405') {
      setIsAdminAuthenticated(true);
      setLoginError(null);
      try {
        sessionStorage.setItem('hamja_admin_auth', 'true');
      } catch (e) {}
    } else {
      setLoginError('نام کاربری یا رمز عبور ادمین نادرست است.');
    }
  };

  const handleAdminLogout = () => {
    setIsAdminAuthenticated(false);
    try {
      sessionStorage.removeItem('hamja_admin_auth');
    } catch (e) {}
  };

  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [previewImage, setPreviewImage] = useState<{ url: string; title: string } | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Rejection Modal State
  const [rejectingUser, setRejectingUser] = useState<UserProfile | null>(null);
  const [rejectionReason, setRejectionReason] = useState<string>(
    'تصویر کارت ملی ناخواناست و مشخصات به وضوح دیده نمی‌شود.'
  );

  const pendingCount = usersList.filter((u) => u.verification_status === 'pending').length;
  const approvedCount = usersList.filter((u) => u.verification_status === 'approved').length;

  const filteredUsers = usersList.filter((u) => {
    if (filterStatus === 'all') return true;
    return u.verification_status === filterStatus;
  });

  const outreachUsers = usersList.filter((u) => Boolean(u.username || u.phone));
  const outreachCounts = {
    all: outreachUsers.length,
    sent: outreachUsers.filter((u) => sentUserIds[u.id]).length,
    unsent: outreachUsers.filter((u) => !sentUserIds[u.id]).length,
  };

  const filteredOutreachUsers = outreachUsers.filter((u) => {
    const isSent = Boolean(sentUserIds[u.id]);
    const matchesStatus =
      outreachStatusFilter === 'all' ||
      (outreachStatusFilter === 'sent' ? isSent : !isSent);
    const q = outreachSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      u.full_name?.toLowerCase().includes(q) ||
      u.city?.toLowerCase().includes(q) ||
      u.username?.toLowerCase().includes(q) ||
      u.phone?.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  const persistSentIds = (next: Record<string, boolean>) => {
    setSentUserIds(next);
    try {
      if (typeof window !== 'undefined') {
        localStorage.setItem('hamja_admin_telegram_sent_v1', JSON.stringify(next));
      }
    } catch {
      // ignore
    }
  };

  const toggleUserSent = (userId: string) => {
    const next = { ...sentUserIds, [userId]: !sentUserIds[userId] };
    persistSentIds(next);
  };

  const buildOutreachMessage = (user: UserProfile): string => {
    const firstName = user.full_name?.trim() || 'دوست عزیز';
    const loginUrl = `${getSiteUrl()}/register`;
    return outreachTemplate
      .replaceAll('{name}', firstName)
      .replaceAll('{username}', user.username || user.phone || '—')
      .replaceAll('{password}', user.password || 'ثبت‌نشده')
      .replaceAll('{login_url}', loginUrl);
  };

  const copyOutreachMessage = async (user: UserProfile, markAsSent = false) => {
    const text = buildOutreachMessage(user);
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
      setCopiedUserId(user.id);
      setTimeout(() => {
        setCopiedUserId((prev) => (prev === user.id ? null : prev));
      }, 2200);
      if (markAsSent && !sentUserIds[user.id]) {
        persistSentIds({ ...sentUserIds, [user.id]: true });
      }
    } catch {
      setActionNotice('کپی خودکار انجام نشد؛ متن پیام را به صورت دستی انتخاب و کپی کنید.');
      setTimeout(() => setActionNotice(null), 3000);
    }
  };

  const downloadOutreachText = () => {
    const lines = filteredOutreachUsers.map((u, idx) => {
      const tgUrl = formatTelegramPhoneUrl(u.phone) || '—';
      const status = sentUserIds[u.id] ? 'ارسال شده' : 'در انتظار ارسال';
      return [
        `==============================`,
        `${idx + 1}. ${u.full_name} (${u.city || '—'}) | وضعیت: ${status}`,
        `شماره: ${u.phone || '—'} | لینک تلگرام: ${tgUrl}`,
        `نام کاربری: ${u.username || '—'} | رمز عبور: ${u.password || '—'}`,
        `--- متن پیام ---`,
        buildOutreachMessage(u),
        ``,
      ].join('\n');
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'hambam-telegram-messages.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const requestCounts = {
    all: requestsList.length,
    pending: requestsList.filter((r) => r.status === 'pending').length,
    accepted: requestsList.filter((r) => r.status === 'accepted').length,
    completed: requestsList.filter((r) => r.status === 'completed').length,
    declined: requestsList.filter((r) => r.status === 'declined' || r.status === 'canceled').length,
  };

  const filteredRequests = requestsList.filter((req) => {
    const matchesStatus =
      requestStatusFilter === 'all' ||
      (requestStatusFilter === 'declined'
        ? req.status === 'declined' || req.status === 'canceled'
        : req.status === requestStatusFilter);
    const q = requestSearch.trim();
    const matchesSearch =
      !q ||
      req.sender_name?.includes(q) ||
      req.receiver_name?.includes(q) ||
      req.sender_city?.includes(q) ||
      req.receiver_city?.includes(q) ||
      req.message?.includes(q);
    return matchesStatus && matchesSearch;
  });

  const formatAdminDate = (dateStr?: string) => {
    if (!dateStr) return '—';
    try {
      const d = new Date(dateStr);
      if (!isNaN(d.getTime())) {
        return toPersianDigits(
          new Intl.DateTimeFormat('fa-IR', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          }).format(d)
        );
      }
    } catch {
      // fallback
    }
    return toPersianDigits(dateStr);
  };

  const handleApprove = (user: UserProfile) => {
    approveUser(user.id);
    setActionNotice(`مدارک ${user.full_name} با موفقیت تایید شد.`);
    setTimeout(() => setActionNotice(null), 3000);
  };

  const handleConfirmReject = () => {
    if (!rejectingUser) return;
    rejectUser(rejectingUser.id, rejectionReason);
    setActionNotice(`مدارک ${rejectingUser.full_name} با ذکر دلیل رد شد.`);
    setRejectingUser(null);
    setTimeout(() => setActionNotice(null), 3000);
  };

  const presetReasons = [
    'تصویر کارت ملی ناخواناست و مشخصات به وضوح دیده نمی‌شود.',
    'تصویر سلفی با چهره روی کارت ملی تطابق ندارد.',
    'کارت ملی در تصویر سلفی وجود ندارد یا مبهم است.',
    'عکس مخدوش یا برش‌خورده است؛ لطفاً عکس کامل و واضح بگیرید.',
  ];

  if (!isAdminAuthenticated) {
    return (
      <div className="min-h-screen bg-[#F9F8F6] flex flex-col justify-center items-center p-4 text-right font-sans">
        <div className="w-full max-w-md bg-white rounded-3xl p-8 border border-[#EADFD5] shadow-xl space-y-6">
          <div className="text-center space-y-2">
            <div className="w-16 h-16 rounded-3xl bg-[#1E5647] text-white mx-auto flex items-center justify-center shadow-lg shadow-[#1E5647]/20">
              <ShieldCheck className="w-8 h-8" />
            </div>
            <h1 className="text-xl font-black text-gray-900 pt-2">ورود به پنل مدیریت هم‌بام</h1>
            <p className="text-xs text-gray-500 leading-relaxed">
              این بخش ویژه مدیر سایت جهت تایید هویت و مدیریت اعضا است. لطفاً اطلاعات امنیتی خود را وارد کنید.
            </p>
          </div>

          {loginError && (
            <div className="p-3.5 bg-rose-50 text-rose-700 rounded-2xl border border-rose-200 text-xs font-bold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{loginError}</span>
            </div>
          )}

          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">
                نام کاربری مدیر
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={adminUsername}
                  onChange={(e) => setAdminUsername(e.target.value)}
                  placeholder="admin"
                  className="w-full px-4 py-3 text-sm bg-[#F9F8F6] border border-gray-200 rounded-2xl focus:border-[#1E5647] outline-none font-mono text-left"
                  dir="ltr"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">
                رمز عبور مدیر
              </label>
              <div className="relative">
                <input
                  type="password"
                  required
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-4 py-3 text-sm bg-[#F9F8F6] border border-gray-200 rounded-2xl focus:border-[#1E5647] outline-none text-left"
                  dir="ltr"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3.5 bg-[#1E5647] hover:bg-[#153e33] text-white font-bold rounded-2xl text-sm shadow-md transition-all flex items-center justify-center gap-2"
            >
              <Lock className="w-4 h-4" />
              <span>ورود به پنل ادمین</span>
            </button>
          </form>

          <div className="pt-2 text-center border-t border-gray-100">
            <Link
              href="/"
              className="text-xs text-gray-500 hover:text-[#C25E38] font-semibold transition-colors flex items-center justify-center gap-1"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>بازگشت به صفحه اصلی سایت</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F9F8F6] text-[#1F2937] py-8 text-right font-sans">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Admin Navigation Bar */}
        <div className="bg-white rounded-3xl p-6 border border-[#EADFD5] shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#1E5647] text-white flex items-center justify-center shadow">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black text-gray-800">
                  پنل مدیریت و بررسی مدارک هویتی هم‌بام
                </h1>
                <span className="text-[11px] bg-[#C25E38] text-white font-bold px-2.5 py-0.5 rounded-full">
                  Admin
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-0.5">
                بررسی دستی تصاویر کارت ملی و سلفی کاربران ثبت‌نام‌شده
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            <button
              onClick={() => {
                if (window.confirm('آیا از پاکسازی تمام کاربران، مدارک و روایات واقعی اقامت‌ها اطمینان دارید؟')) {
                  clearAllUsers();
                  setRequestsList([]);
                  setActionNotice('تمام کاربران، درخواست‌ها و روایات اقامت‌ها با موفقیت پاکسازی شدند.');
                  setTimeout(() => setActionNotice(null), 3000);
                }
              }}
              className="w-full sm:w-auto px-4 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold rounded-xl border border-rose-200 transition-colors flex items-center justify-center gap-1.5"
              title="پاکسازی تمام داده‌ها و ریست"
            >
              <Trash2 className="w-4 h-4" />
              <span>پاکسازی کامل کاربران</span>
            </button>

            <button
              onClick={handleAdminLogout}
              className="w-full sm:w-auto px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-1.5"
            >
              <LogOut className="w-4 h-4 text-red-500" />
              <span>خروج از پنل</span>
            </button>

            <Link
              href="/"
              className="w-full sm:w-auto px-4 py-2.5 bg-[#FBF4F0] hover:bg-[#F3E5DD] text-[#C25E38] text-xs font-bold rounded-xl border border-[#C25E38]/20 transition-colors flex items-center justify-center gap-1.5"
            >
              <ArrowRight className="w-4 h-4" />
              <span>مشاهده سایت</span>
            </Link>
          </div>
        </div>

        {/* Action Notice Banner */}
        {actionNotice && (
          <div className="p-4 bg-[#EBF5F1] text-[#1E5647] rounded-2xl border border-[#1E5647]/30 text-xs font-bold flex items-center gap-2 animate-fade-in shadow-sm">
            <CheckCircle2 className="w-4 h-4" />
            <span>{actionNotice}</span>
          </div>
        )}

        {/* Top-level Admin Section Switcher */}
        <div className="bg-white rounded-3xl p-2 border border-[#EADFD5] shadow-sm flex flex-col sm:flex-row gap-2">
          <button
            type="button"
            onClick={() => setActiveSection('users')}
            className={`flex-1 py-3 px-4 rounded-2xl text-xs sm:text-sm font-black transition-all flex items-center justify-center gap-2 ${
              activeSection === 'users'
                ? 'bg-[#1E5647] text-white shadow-md'
                : 'text-gray-600 hover:bg-[#F9F8F6]'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>مدیریت کاربران و احراز هویت ({toPersianDigits(usersList.length)})</span>
            {pendingCount > 0 && (
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                  activeSection === 'users' ? 'bg-amber-400 text-amber-950' : 'bg-amber-100 text-amber-800'
                }`}
              >
                {toPersianDigits(pendingCount)} در انتظار
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveSection('requests');
              fetchRequests();
            }}
            className={`flex-1 py-3 px-4 rounded-2xl text-xs sm:text-sm font-black transition-all flex items-center justify-center gap-2 ${
              activeSection === 'requests'
                ? 'bg-[#C25E38] text-white shadow-md'
                : 'text-gray-600 hover:bg-[#F9F8F6]'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span>درخواست‌های میزبانی، وضعیت و نظرات ({toPersianDigits(requestsList.length)})</span>
            {requestCounts.pending > 0 && (
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                  activeSection === 'requests' ? 'bg-white text-[#C25E38]' : 'bg-[#FBF4F0] text-[#C25E38]'
                }`}
              >
                {toPersianDigits(requestCounts.pending)} فعال
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveSection('outreach')}
            className={`flex-1 py-3 px-4 rounded-2xl text-xs sm:text-sm font-black transition-all flex items-center justify-center gap-2 ${
              activeSection === 'outreach'
                ? 'bg-sky-600 text-white shadow-md'
                : 'text-gray-600 hover:bg-[#F9F8F6]'
            }`}
          >
            <Send className="w-4 h-4" />
            <span>پیام تلگرام و اطلاعات ورود ({toPersianDigits(outreachCounts.all)})</span>
            {outreachCounts.unsent > 0 && (
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                  activeSection === 'outreach' ? 'bg-white text-sky-700' : 'bg-sky-50 text-sky-700'
                }`}
              >
                {toPersianDigits(outreachCounts.unsent)} باقی‌مانده
              </span>
            )}
          </button>
        </div>

        {/* ============================================================== */}
        {/* SECTION 1: USERS & IDENTITY VERIFICATION                       */}
        {/* ============================================================== */}
        {activeSection === 'users' && (
          <>
            {/* Stats and Filter Tabs */}
            <div className="bg-white rounded-3xl p-5 border border-[#EADFD5] shadow-sm flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <button
                  onClick={() => setFilterStatus('all')}
                  className={`px-4 py-2 text-xs font-bold rounded-xl transition-all shrink-0 ${
                    filterStatus === 'all'
                      ? 'bg-[#1F2937] text-white shadow-sm'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  همه کاربران ({toPersianDigits(usersList.length)})
                </button>

                <button
                  onClick={() => setFilterStatus('pending')}
                  className={`px-4 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 shrink-0 ${
                    filterStatus === 'pending'
                      ? 'bg-amber-500 text-white shadow-sm'
                      : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>در انتظار بررسی دستی</span>
                  <span className="w-5 h-5 rounded-full bg-white text-amber-800 text-[10px] flex items-center justify-center font-bold">
                    {toPersianDigits(pendingCount)}
                  </span>
                </button>

                <button
                  onClick={() => setFilterStatus('approved')}
                  className={`px-4 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 shrink-0 ${
                    filterStatus === 'approved'
                      ? 'bg-[#1E5647] text-white shadow-sm'
                      : 'bg-[#EBF5F1] text-[#1E5647] border border-[#1E5647]/20 hover:bg-[#d8ece4]'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>هویت تأییدشده ({toPersianDigits(approvedCount)})</span>
                </button>

                <button
                  onClick={() => setFilterStatus('unverified')}
                  className={`px-4 py-2 text-xs font-bold rounded-xl transition-all shrink-0 ${
                    filterStatus === 'unverified'
                      ? 'bg-[#C25E38] text-white shadow-sm'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  احراز نشده
                </button>
              </div>

              <div className="text-xs text-gray-500 font-medium">
                نمایش {toPersianDigits(filteredUsers.length)} از {toPersianDigits(usersList.length)} کاربر
              </div>
            </div>

            {/* Users List */}
            <div className="space-y-4">
              {filteredUsers.length > 0 ? (
                filteredUsers.map((user) => {
                  const hasDocs = !!user.verification_docs?.national_card_url;
                  const isCurrentUser = currentUser?.id === user.id;

                  return (
                    <div
                      key={user.id}
                      className={`bg-white rounded-3xl p-6 border shadow-sm transition-all ${
                        user.verification_status === 'pending'
                          ? 'border-amber-300 ring-2 ring-amber-100'
                          : user.verification_status === 'rejected'
                          ? 'border-rose-300 bg-rose-50/20'
                          : 'border-[#EADFD5]'
                      }`}
                    >
                      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
                        {/* User Identity & Info */}
                        <div className="flex items-start gap-4 flex-1">
                          <img
                            src={getAvatarUrl(user.avatar_url)}
                            alt={user.full_name}
                            className="w-16 h-16 rounded-2xl object-cover ring-2 ring-[#EADFD5] bg-[#F4EFEA] shrink-0"
                          />

                          <div className="space-y-1.5 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-base font-bold text-gray-900">{user.full_name}</h3>

                              {/* Username Badge */}
                              {user.username && (
                                <span dir="ltr" className="text-xs font-mono text-gray-500 bg-gray-100 px-2 py-0.5 rounded-lg inline-block">
                                  @{user.username}
                                </span>
                              )}

                              {/* Verification Status Badge */}
                              {user.verification_status === 'approved' && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EBF5F1] text-[#1E5647] text-[11px] font-bold border border-[#1E5647]/20">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  هویت تأییدشده
                                </span>
                              )}
                              {user.verification_status === 'pending' && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[11px] font-bold border border-amber-200">
                                  <Clock className="w-3.5 h-3.5 animate-spin" />
                                  در انتظار بررسی دستی
                                </span>
                              )}
                              {user.verification_status === 'unverified' && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-600 text-[11px] font-medium">
                                  بدون مدارک
                                </span>
                              )}
                              {user.verification_status === 'rejected' && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[11px] font-bold border border-rose-200">
                                  <XCircle className="w-3.5 h-3.5" />
                                  رد شده
                                </span>
                              )}

                              {user.is_paused && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[11px] font-bold border border-amber-200">
                                  <PauseCircle className="w-3.5 h-3.5 text-amber-600" />
                                  حساب موقتاً غیرفعال
                                </span>
                              )}

                              {isCurrentUser && (
                                <span className="text-[10px] bg-sky-100 text-sky-800 font-bold px-2 py-0.5 rounded-md">
                                  کاربر فعلی لاگین‌شده
                                </span>
                              )}
                            </div>

                            {/* Contact & Demographics */}
                            <div className="flex flex-wrap items-center gap-4 text-xs text-gray-600 pt-0.5">
                              <span className="flex items-center gap-1">
                                <MapPin className="w-3.5 h-3.5 text-[#C25E38]" />
                                {user.city}
                              </span>
                              {user.phone && (
                                <span className="flex items-center gap-1 font-mono text-gray-700" dir="ltr">
                                  <Phone className="w-3.5 h-3.5 text-gray-400" />
                                  {user.phone}
                                </span>
                              )}
                              {user.instagram && (
                                <span className="flex items-center gap-1 font-mono text-gray-700" dir="ltr">
                                  <Camera className="w-3.5 h-3.5 text-pink-600" />
                                  @{user.instagram}
                                </span>
                              )}
                              {user.age && <span>{user.age} سال</span>}
                              {user.job_education && <span className="text-gray-500">({user.job_education})</span>}
                            </div>

                            {/* Rejection Notice if rejected */}
                            {user.verification_status === 'rejected' && user.rejection_reason && (
                              <div className="mt-2 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-1.5">
                                <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                                <span>
                                  <strong>دلیل رد ثبت‌شده:</strong> {user.rejection_reason}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Uploaded Documents Preview & Approval Actions */}
                        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 w-full lg:w-auto pt-4 lg:pt-0 border-t lg:border-t-0 border-gray-100">
                          {hasDocs && user.verification_docs ? (
                            <div className="flex items-center gap-3">
                              {/* Card Thumbnail */}
                              {user.verification_docs.national_card_url && (
                                <div
                                  onClick={() =>
                                    setPreviewImage({
                                      url: user.verification_docs!.national_card_url!,
                                      title: `عکس کارت ملی: ${user.full_name}`,
                                    })
                                  }
                                  className="group relative cursor-pointer"
                                >
                                  <img
                                    src={user.verification_docs.national_card_url}
                                    alt="کارت ملی"
                                    className="w-16 h-16 rounded-xl object-cover border-2 border-gray-200 group-hover:border-[#C25E38] shadow-sm transition-all"
                                  />
                                  <div className="absolute inset-0 bg-black/40 rounded-xl opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity">
                                    <Eye className="w-4 h-4" />
                                  </div>
                                  <span className="block text-[9px] text-gray-500 text-center mt-1">
                                    کارت ملی
                                  </span>
                                </div>
                              )}

                              {/* Selfie Thumbnail */}
                              {user.verification_docs.selfie_with_card_url && (
                                <div
                                  onClick={() =>
                                    setPreviewImage({
                                      url: user.verification_docs!.selfie_with_card_url!,
                                      title: `سلفی با کارت ملی: ${user.full_name}`,
                                    })
                                  }
                                  className="group relative cursor-pointer"
                                >
                                  <img
                                    src={user.verification_docs.selfie_with_card_url}
                                    alt="سلفی با کارت ملی"
                                    className="w-16 h-16 rounded-xl object-cover border-2 border-gray-200 group-hover:border-[#C25E38] shadow-sm transition-all"
                                  />
                                  <div className="absolute inset-0 bg-black/40 rounded-xl opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity">
                                    <Eye className="w-4 h-4" />
                                  </div>
                                  <span className="block text-[9px] text-gray-500 text-center mt-1">
                                    سلفی با کارت
                                  </span>
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-gray-400 italic">
                              هنوز مدرکی ارسال نکرده است
                            </span>
                          )}

                          {/* Approval Buttons */}
                          <div className="flex flex-wrap items-center gap-2">
                            {user.verification_status !== 'approved' && (
                              <button
                                onClick={() => handleApprove(user)}
                                className="px-4 py-2 bg-[#1E5647] hover:bg-[#164337] text-white text-xs font-bold rounded-xl shadow transition-colors flex items-center gap-1.5"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>تأیید مدارک</span>
                              </button>
                            )}

                            {user.verification_status !== 'rejected' && (
                              <button
                                onClick={() => setRejectingUser(user)}
                                className="px-3 py-2 bg-gray-100 hover:bg-rose-100 text-gray-700 hover:text-rose-700 text-xs font-bold rounded-xl transition-colors flex items-center gap-1"
                              >
                                <X className="w-3.5 h-3.5" />
                                <span>رد مدارک</span>
                              </button>
                            )}

                            <button
                              onClick={() => switchUser(user.id)}
                              title="ورود به عنوان این کاربر برای تست در سایت"
                              className="px-3 py-2 text-xs font-semibold text-gray-500 hover:text-gray-800 hover:bg-gray-100 rounded-xl transition-colors"
                            >
                              سوییچ لاگین
                            </button>

                            <button
                              onClick={() => {
                                if (window.confirm(`آیا از حذف کامل کاربر «${user.full_name}» و تمام درخواست‌ها و روایات اقامت مرتبط اطمینان دارید؟`)) {
                                  deleteSingleUser(user.id);
                                  setActionNotice(`کاربر ${user.full_name} و داده‌های مرتبط با موفقیت حذف شدند.`);
                                  setTimeout(() => setActionNotice(null), 3000);
                                }
                              }}
                              title="حذف کامل این کاربر از سامانه"
                              className="px-2.5 py-2 text-xs font-semibold text-rose-600 hover:text-rose-800 hover:bg-rose-50 rounded-xl transition-colors flex items-center gap-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>حذف کاربر</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="bg-white rounded-3xl p-12 text-center border border-[#EADFD5] space-y-4">
                  <div className="w-16 h-16 rounded-2xl bg-gray-100 text-gray-400 flex items-center justify-center mx-auto">
                    <User className="w-8 h-8" />
                  </div>
                  {usersList.length === 0 ? (
                    <>
                      <div className="space-y-1">
                        <h4 className="text-base font-bold text-gray-800">هیچ کاربری در سامانه ثبت‌نام نکرده است</h4>
                        <p className="text-xs text-gray-500 max-w-sm mx-auto leading-relaxed">
                          تمام داده‌های تستی پاکسازی شدند. شما می‌توانید از طریق صفحه ثبت‌نام، اولین کاربران آزمایشی را بسازید.
                        </p>
                      </div>
                      <div>
                        <Link
                          href="/register"
                          className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#C25E38] hover:bg-[#A84E2D] text-white text-xs font-bold rounded-xl shadow transition-colors"
                        >
                          ثبت‌نام اولین کاربر
                        </Link>
                      </div>
                    </>
                  ) : (
                    <>
                      <h4 className="text-base font-bold text-gray-700">کاربری در این وضعیت یافت نشد</h4>
                      <p className="text-xs text-gray-400 mt-1">می‌توانید فیلتر وضعیت را روی «همه کاربران» بگذارید.</p>
                    </>
                  )}
                </div>
              )}
            </div>
          </>
        )}

        {/* ============================================================== */}
        {/* SECTION 2: HOSTING/STAY REQUESTS, STATUS & MUTUAL REVIEWS      */}
        {/* ============================================================== */}
        {activeSection === 'requests' && (
          <div className="space-y-4">
            {/* Requests Filter & Search Bar */}
            <div className="bg-white rounded-3xl p-5 border border-[#EADFD5] shadow-sm space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="relative flex-1">
                  <input
                    type="text"
                    value={requestSearch}
                    onChange={(e) => setRequestSearch(e.target.value)}
                    placeholder="جستجو بر اساس نام فرستنده، گیرنده، شهر یا متن پیام..."
                    className="w-full px-4 py-2.5 pr-10 bg-[#F9F8F6] border border-gray-200 rounded-2xl text-xs sm:text-sm outline-none focus:border-[#C25E38]"
                  />
                  <Search className="w-4 h-4 text-gray-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                </div>

                <button
                  type="button"
                  onClick={fetchRequests}
                  disabled={isLoadingRequests}
                  className="px-4 py-2.5 bg-[#FBF4F0] hover:bg-[#F3E5DD] text-[#C25E38] text-xs font-bold rounded-2xl border border-[#C25E38]/20 transition-colors flex items-center justify-center gap-1.5 shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingRequests ? 'animate-spin' : ''}`} />
                  <span>بروزرسانی لیست درخواست‌ها</span>
                </button>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setRequestStatusFilter('all')}
                  className={`px-3.5 py-2 text-xs font-bold rounded-xl transition-all whitespace-nowrap ${
                    requestStatusFilter === 'all'
                      ? 'bg-[#1F2937] text-white shadow-sm'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  همه درخواست‌ها ({toPersianDigits(requestCounts.all)})
                </button>

                <button
                  type="button"
                  onClick={() => setRequestStatusFilter('pending')}
                  className={`px-3.5 py-2 text-xs font-bold rounded-xl transition-all whitespace-nowrap flex items-center gap-1.5 ${
                    requestStatusFilter === 'pending'
                      ? 'bg-amber-500 text-white shadow-sm'
                      : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>در انتظار پاسخ ({toPersianDigits(requestCounts.pending)})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setRequestStatusFilter('accepted')}
                  className={`px-3.5 py-2 text-xs font-bold rounded-xl transition-all whitespace-nowrap flex items-center gap-1.5 ${
                    requestStatusFilter === 'accepted'
                      ? 'bg-sky-600 text-white shadow-sm'
                      : 'bg-sky-50 text-sky-800 border border-sky-200 hover:bg-sky-100'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>پذیرفته‌شده / ناتمام ({toPersianDigits(requestCounts.accepted)})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setRequestStatusFilter('completed')}
                  className={`px-3.5 py-2 text-xs font-bold rounded-xl transition-all whitespace-nowrap flex items-center gap-1.5 ${
                    requestStatusFilter === 'completed'
                      ? 'bg-[#1E5647] text-white shadow-sm'
                      : 'bg-[#EBF5F1] text-[#1E5647] border border-[#1E5647]/20 hover:bg-[#d8ece4]'
                  }`}
                >
                  <Star className="w-3.5 h-3.5" />
                  <span>تکمیل‌شده ({toPersianDigits(requestCounts.completed)})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setRequestStatusFilter('declined')}
                  className={`px-3.5 py-2 text-xs font-bold rounded-xl transition-all whitespace-nowrap flex items-center gap-1.5 ${
                    requestStatusFilter === 'declined'
                      ? 'bg-rose-600 text-white shadow-sm'
                      : 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'
                  }`}
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>رد / لغو شده ({toPersianDigits(requestCounts.declined)})</span>
                </button>
              </div>
            </div>

            {/* Requests Cards List */}
            {filteredRequests.length > 0 ? (
              <div className="space-y-4">
                {filteredRequests.map((req) => {
                  const isInvitation = req.request_type === 'host_invitation';
                  const mutualReviews = extractMutualReviews(req.host_response_note);
                  const legacyReview = !mutualReviews.guest_review && !mutualReviews.host_review
                    ? extractReviewInfo(req.host_response_note)
                    : null;

                  const guestReview: SingleReviewData | undefined =
                    mutualReviews.guest_review ||
                    (legacyReview && legacyReview.reviewer_role !== 'host'
                      ? {
                          rating: legacyReview.rating,
                          comment: legacyReview.comment,
                          tags: legacyReview.tags,
                          completed_at: legacyReview.completed_at,
                        }
                      : undefined);

                  const hostReview: SingleReviewData | undefined =
                    mutualReviews.host_review ||
                    (legacyReview && legacyReview.reviewer_role === 'host'
                      ? {
                          rating: legacyReview.rating,
                          comment: legacyReview.comment,
                          tags: legacyReview.tags,
                          completed_at: legacyReview.completed_at,
                        }
                      : undefined);

                  const unlockedInfo = req.exact_address_unlocked
                    ? extractPhoneAndAddress(req.exact_address_unlocked)
                    : null;
                  const declineInfo =
                    req.status === 'declined'
                      ? extractDeclineReason(req.host_response_note)
                      : null;

                  const hostSideName = isInvitation ? req.sender_name : req.receiver_name;
                  const guestSideName = isInvitation ? req.receiver_name : req.sender_name;

                  return (
                    <div
                      key={req.id}
                      className="bg-white rounded-3xl p-5 sm:p-6 border border-[#EADFD5] shadow-sm space-y-4"
                    >
                      {/* Request Top Row: Type, Status, Timestamp */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gray-100">
                        <div className="flex flex-wrap items-center gap-2">
                          {isInvitation ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EBF5F1] text-[#1E5647] text-xs font-bold border border-[#1E5647]/20">
                              <Home className="w-3.5 h-3.5" />
                              پیشنهاد میزبانی (میزبان ← مسافر)
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FBF4F0] text-[#C25E38] text-xs font-bold border border-[#C25E38]/20">
                              <Compass className="w-3.5 h-3.5" />
                              درخواست مهمان شدن (مسافر ← میزبان)
                            </span>
                          )}

                          {req.status === 'pending' && (
                            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-50 text-amber-800 text-xs font-bold border border-amber-200">
                              <Clock className="w-3.5 h-3.5" />
                              در انتظار پاسخ · هنوز تکمیل نشده
                            </span>
                          )}
                          {req.status === 'accepted' && (
                            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-sky-50 text-sky-800 text-xs font-bold border border-sky-200">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              پذیرفته‌شده · سفر هنوز تکمیل نشده
                            </span>
                          )}
                          {req.status === 'completed' && (
                            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#1E5647] text-white text-xs font-bold">
                              <Star className="w-3.5 h-3.5 fill-amber-300 text-amber-300" />
                              تکمیل‌شده
                            </span>
                          )}
                          {req.status === 'declined' && (
                            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-rose-50 text-rose-700 text-xs font-bold border border-rose-200">
                              <XCircle className="w-3.5 h-3.5" />
                              رد شده
                            </span>
                          )}
                          {req.status === 'canceled' && (
                            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-gray-100 text-gray-600 text-xs font-bold border border-gray-200">
                              <XCircle className="w-3.5 h-3.5" />
                              لغو شده
                            </span>
                          )}
                        </div>

                        <div className="text-[11px] text-gray-500 flex items-center gap-2">
                          <span>ثبت: {formatAdminDate(req.created_at)}</span>
                        </div>
                      </div>

                      {/* Sender, Receiver & Dates Info */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {/* Sender */}
                        <div className="p-3.5 rounded-2xl bg-[#F9F8F6] border border-gray-200/70 flex items-center gap-3">
                          <img
                            src={getAvatarUrl(req.sender_avatar)}
                            alt={req.sender_name}
                            className="w-11 h-11 rounded-xl object-cover bg-white ring-1 ring-[#EADFD5] shrink-0"
                          />
                          <div className="min-w-0">
                            <span className="text-[10px] font-bold text-gray-400 block">
                              فرستنده ({isInvitation ? 'میزبان' : 'مسافر / مهمان'})
                            </span>
                            <Link
                              href={`/members/${req.sender_id}`}
                              className="text-xs font-black text-gray-900 hover:text-[#C25E38] truncate block"
                            >
                              {req.sender_name}
                            </Link>
                            <span className="text-[11px] text-gray-500">{req.sender_city}</span>
                          </div>
                        </div>

                        {/* Receiver */}
                        <div className="p-3.5 rounded-2xl bg-[#F9F8F6] border border-gray-200/70 flex items-center gap-3">
                          <img
                            src={getAvatarUrl(req.receiver_avatar)}
                            alt={req.receiver_name}
                            className="w-11 h-11 rounded-xl object-cover bg-white ring-1 ring-[#EADFD5] shrink-0"
                          />
                          <div className="min-w-0">
                            <span className="text-[10px] font-bold text-gray-400 block">
                              گیرنده ({isInvitation ? 'مسافر / مهمان' : 'میزبان'})
                            </span>
                            <Link
                              href={`/members/${req.receiver_id}`}
                              className="text-xs font-black text-gray-900 hover:text-[#C25E38] truncate block"
                            >
                              {req.receiver_name}
                            </Link>
                            <span className="text-[11px] text-gray-500">{req.receiver_city}</span>
                          </div>
                        </div>

                        {/* Stay Dates & Guest Count */}
                        <div className="p-3.5 rounded-2xl bg-[#F9F8F6] border border-gray-200/70 flex flex-col justify-center space-y-1 text-xs">
                          <div className="flex items-center gap-1.5 text-gray-700 font-bold">
                            <Calendar className="w-3.5 h-3.5 text-[#C25E38]" />
                            <span>
                              {toPersianDigits(req.start_date)} تا {toPersianDigits(req.end_date)}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-gray-600">
                            <Users className="w-3.5 h-3.5 text-gray-400" />
                            <span>تعداد مهمان: {toPersianDigits(req.guest_count)} نفر</span>
                          </div>
                        </div>
                      </div>

                      {/* Initial Request Message */}
                      {req.message && (
                        <div className="p-3.5 rounded-2xl bg-[#FBF4F0]/60 border border-[#C25E38]/15 text-xs text-gray-700 leading-relaxed">
                          <span className="font-bold text-gray-900 ml-1">پیام درخواست:</span>
                          {req.message}
                        </div>
                      )}

                      {/* Unlocked Contact/Address Info */}
                      {unlockedInfo && (unlockedInfo.phone || unlockedInfo.guest_phone || unlockedInfo.address) && (
                        <div className="p-3.5 rounded-2xl bg-[#EBF5F1]/60 border border-[#1E5647]/20 text-xs text-gray-800 flex flex-wrap items-center gap-4">
                          {unlockedInfo.phone && (
                            <span className="flex items-center gap-1 font-semibold">
                              <Phone className="w-3.5 h-3.5 text-[#1E5647]" />
                              تلفن میزبان: <span dir="ltr" className="font-mono">{unlockedInfo.phone}</span>
                            </span>
                          )}
                          {unlockedInfo.guest_phone && (
                            <span className="flex items-center gap-1 font-semibold">
                              <Phone className="w-3.5 h-3.5 text-[#1E5647]" />
                              تلفن مهمان: <span dir="ltr" className="font-mono">{unlockedInfo.guest_phone}</span>
                            </span>
                          )}
                          {unlockedInfo.address && (
                            <span className="flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-[#1E5647]" />
                              نشانی: {unlockedInfo.address}
                            </span>
                          )}
                        </div>
                      )}

                      {/* Decline Reason if declined */}
                      {declineInfo && (
                        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 space-y-1">
                          <div>
                            <strong>علت رد درخواست:</strong> {declineInfo.reason}
                          </div>
                          {declineInfo.note && (
                            <div className="text-rose-700">توضیح تکمیلی: {declineInfo.note}</div>
                          )}
                        </div>
                      )}

                      {/* Mutual Reviews / Both Parties Feedback Section */}
                      <div className="pt-2 space-y-2.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-black text-gray-800 flex items-center gap-1.5">
                            <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
                            <span>وضعیت تکمیل و نظرات طرفین</span>
                          </span>
                          <span className="text-[11px] font-bold text-gray-500">
                            {req.status === 'completed'
                              ? 'اقامت تکمیل شده است'
                              : 'اقامت هنوز تکمیل نشده است'}
                          </span>
                        </div>

                        {guestReview || hostReview ? (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {/* Guest's review of Host */}
                            <div className="p-3.5 rounded-2xl bg-[#F9F8F6] border border-[#EADFD5] space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-black text-[#1E5647]">
                                  نظر مهمان ({guestReview?.reviewer_name || guestSideName}) درباره میزبان
                                </span>
                                {guestReview && (
                                  <span className="inline-flex items-center gap-1 text-xs font-black text-amber-600 bg-white px-2 py-0.5 rounded-full border border-amber-200">
                                    <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                                    {toPersianDigits(guestReview.rating)} / ۵
                                  </span>
                                )}
                              </div>
                              {guestReview ? (
                                <>
                                  <p className="text-xs text-gray-700 leading-relaxed">
                                    {guestReview.comment || 'بدون متن توضیحی'}
                                  </p>
                                  {guestReview.tags && guestReview.tags.length > 0 && (
                                    <div className="flex flex-wrap gap-1">
                                      {guestReview.tags.map((t) => (
                                        <span key={t} className="text-[10px] px-2 py-0.5 rounded-lg bg-white border border-gray-200 text-gray-600">
                                          #{t}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </>
                              ) : (
                                <p className="text-[11px] text-gray-400 italic">
                                  مهمان هنوز نظری ثبت نکرده است.
                                </p>
                              )}
                            </div>

                            {/* Host's review of Guest */}
                            <div className="p-3.5 rounded-2xl bg-[#F9F8F6] border border-[#EADFD5] space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-black text-[#C25E38]">
                                  نظر میزبان ({hostReview?.reviewer_name || hostSideName}) درباره مهمان
                                </span>
                                {hostReview && (
                                  <span className="inline-flex items-center gap-1 text-xs font-black text-amber-600 bg-white px-2 py-0.5 rounded-full border border-amber-200">
                                    <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                                    {toPersianDigits(hostReview.rating)} / ۵
                                  </span>
                                )}
                              </div>
                              {hostReview ? (
                                <>
                                  <p className="text-xs text-gray-700 leading-relaxed">
                                    {hostReview.comment || 'بدون متن توضیحی'}
                                  </p>
                                  {hostReview.tags && hostReview.tags.length > 0 && (
                                    <div className="flex flex-wrap gap-1">
                                      {hostReview.tags.map((t) => (
                                        <span key={t} className="text-[10px] px-2 py-0.5 rounded-lg bg-white border border-gray-200 text-gray-600">
                                          #{t}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </>
                              ) : (
                                <p className="text-[11px] text-gray-400 italic">
                                  میزبان هنوز نظری ثبت نکرده است.
                                </p>
                              )}
                            </div>
                          </div>
                        ) : (
                          <div className="p-3 rounded-2xl bg-gray-50 border border-gray-200 text-[11px] text-gray-600 leading-relaxed">
                            {req.status === 'pending' &&
                              'این درخواست هنوز در انتظار پاسخ است و تکمیل نشده؛ پس از پذیرش و پایان سفر، نظرات مهمان و میزبان در اینجا نمایش داده می‌شوند.'}
                            {req.status === 'accepted' &&
                              'این درخواست پذیرفته شده ولی هنوز به اتمام نرسیده است؛ پس از ثبت تجربه توسط مهمان یا میزبان، نظر طرفین در همین بخش نمایش داده می‌شود.'}
                            {req.status === 'completed' &&
                              'اقامت به اتمام رسیده ولی متن نظری یافت نشد.'}
                            {(req.status === 'declined' || req.status === 'canceled') &&
                              'این درخواست بدون انجام سفر بسته شده و نظری ثبت نشده است.'}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="bg-white rounded-3xl p-12 text-center border border-[#EADFD5] space-y-3">
                <div className="w-14 h-14 rounded-2xl bg-gray-100 text-gray-400 flex items-center justify-center mx-auto">
                  <MessageSquare className="w-7 h-7" />
                </div>
                <h4 className="text-base font-bold text-gray-700">
                  {isLoadingRequests
                    ? 'در حال بارگذاری درخواست‌ها...'
                    : 'هنوز درخواستی با این فیلتر ثبت نشده است'}
                </h4>
                <p className="text-xs text-gray-400">
                  به محض ارسال درخواست میزبانی یا مهمانی بین اعضا، جزئیات، وضعیت و نظرات طرفین در اینجا قابل مشاهده است.
                </p>
              </div>
            )}
          </div>
        )}

        {/* ============================================================== */}
        {/* SECTION 3: TELEGRAM OUTREACH & LOGIN CREDENTIALS               */}
        {/* ============================================================== */}
        {activeSection === 'outreach' && (
          <div className="space-y-6">
            {/* Template Editor & Guide */}
            <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#EADFD5] shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <h2 className="text-sm sm:text-base font-black text-gray-900 flex items-center gap-2">
                    <Send className="w-4 h-4 text-sky-600" />
                    <span>ارسال اطلاعات ورود اعضا در تلگرام</span>
                  </h2>
                  <p className="text-xs text-gray-500 leading-relaxed">
                    روی دکمه «کپی پیام و باز کردن تلگرام» کنار هر عضو کلیک کنید تا متن پیام آماده کپی شود و صفحه چت تلگرام او باز شود؛ سپس در تلگرام فقط Paste و Send بزنید.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={downloadOutreachText}
                    className="px-3.5 py-2 bg-[#F9F8F6] hover:bg-gray-100 text-gray-800 border border-[#EADFD5] rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5 text-[#1E5647]" />
                    <span>دانلود فایل متنی پیام‌ها</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOutreachTemplate(DEFAULT_OUTREACH_TEMPLATE)}
                    className="px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold flex items-center gap-1 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>متن پیش‌فرض</span>
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-500">
                  <span className="font-bold text-gray-700">قالب پیام (متغیرهای قابل استفاده):</span>
                  <span dir="ltr" className="font-mono text-[11px] text-gray-500">
                    {'{name}'} · {'{username}'} · {'{password}'} · {'{login_url}'}
                  </span>
                </div>
                <textarea
                  rows={6}
                  value={outreachTemplate}
                  onChange={(e) => setOutreachTemplate(e.target.value)}
                  className="w-full p-3.5 text-xs bg-[#F9F8F6] border border-[#EADFD5] rounded-2xl outline-none focus:border-sky-500 leading-relaxed"
                />
              </div>
            </div>

            {/* Filters & Search */}
            <div className="bg-white rounded-3xl p-5 border border-[#EADFD5] shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => setOutreachStatusFilter('all')}
                    className={`px-3.5 py-2 text-xs font-bold rounded-xl transition-all shrink-0 ${
                      outreachStatusFilter === 'all'
                        ? 'bg-[#1F2937] text-white shadow-sm'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    همه ({toPersianDigits(outreachCounts.all)})
                  </button>
                  <button
                    type="button"
                    onClick={() => setOutreachStatusFilter('unsent')}
                    className={`px-3.5 py-2 text-xs font-bold rounded-xl transition-all shrink-0 ${
                      outreachStatusFilter === 'unsent'
                        ? 'bg-sky-600 text-white shadow-sm'
                        : 'bg-sky-50 text-sky-800 border border-sky-200 hover:bg-sky-100'
                    }`}
                  >
                    ارسال‌نشده ({toPersianDigits(outreachCounts.unsent)})
                  </button>
                  <button
                    type="button"
                    onClick={() => setOutreachStatusFilter('sent')}
                    className={`px-3.5 py-2 text-xs font-bold rounded-xl transition-all shrink-0 ${
                      outreachStatusFilter === 'sent'
                        ? 'bg-[#1E5647] text-white shadow-sm'
                        : 'bg-[#EBF5F1] text-[#1E5647] border border-[#1E5647]/20 hover:bg-[#d8ece4]'
                    }`}
                  >
                    ارسال‌شده ({toPersianDigits(outreachCounts.sent)})
                  </button>
                </div>

                <div className="text-xs text-gray-500 font-bold">
                  پیشرفت ارسال: {toPersianDigits(outreachCounts.sent)} از {toPersianDigits(outreachCounts.all)}
                </div>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-gray-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={outreachSearch}
                  onChange={(e) => setOutreachSearch(e.target.value)}
                  placeholder="جستجو بر اساس نام، شهر، شماره تماس یا نام کاربری..."
                  className="w-full pr-10 pl-4 py-2.5 text-xs bg-[#F9F8F6] border border-[#EADFD5] rounded-xl outline-none focus:border-sky-500"
                />
              </div>
            </div>

            {/* Outreach Member Cards */}
            <div className="space-y-4">
              {filteredOutreachUsers.length > 0 ? (
                filteredOutreachUsers.map((user, idx) => {
                  const tgUrl = formatTelegramPhoneUrl(user.phone);
                  const isSent = Boolean(sentUserIds[user.id]);
                  const isCopied = copiedUserId === user.id;
                  const messagePreview = buildOutreachMessage(user);

                  return (
                    <div
                      key={user.id}
                      className={`bg-white rounded-3xl p-5 sm:p-6 border shadow-sm space-y-4 transition-all ${
                        isSent ? 'border-[#1E5647]/30 bg-[#F7FBF9]' : 'border-[#EADFD5]'
                      }`}
                    >
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="flex items-start gap-3.5">
                          <img
                            src={getAvatarUrl(user.avatar_url)}
                            alt={user.full_name}
                            className="w-12 h-12 rounded-2xl object-cover ring-2 ring-[#EADFD5] bg-[#F4EFEA] shrink-0"
                          />
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[11px] font-bold text-gray-400">
                                #{toPersianDigits(idx + 1)}
                              </span>
                              <h3 className="text-sm sm:text-base font-black text-gray-900">
                                {user.full_name}
                              </h3>
                              <span className="text-xs text-gray-500 flex items-center gap-1">
                                <MapPin className="w-3 h-3 text-[#C25E38]" />
                                {user.city}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                                  isSent
                                    ? 'bg-[#EBF5F1] text-[#1E5647] border-[#1E5647]/20'
                                    : 'bg-amber-50 text-amber-800 border-amber-200'
                                }`}
                              >
                                {isSent ? (
                                  <>
                                    <CheckCheck className="w-3 h-3" />
                                    ارسال شده
                                  </>
                                ) : (
                                  <>
                                    <Clock className="w-3 h-3" />
                                    در انتظار ارسال
                                  </>
                                )}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600 pt-0.5">
                              {user.phone && (
                                <span dir="ltr" className="font-mono bg-gray-100 px-2 py-0.5 rounded-lg">
                                  📱 {user.phone}
                                </span>
                              )}
                              {user.username && (
                                <span dir="ltr" className="font-mono bg-sky-50 text-sky-900 px-2 py-0.5 rounded-lg border border-sky-200">
                                  user: {user.username}
                                </span>
                              )}
                              {user.password && (
                                <span dir="ltr" className="font-mono bg-amber-50 text-amber-900 px-2 py-0.5 rounded-lg border border-amber-200">
                                  pass: {user.password}
                                </span>
                              )}
                              {user.instagram && (
                                <span dir="ltr" className="font-mono text-pink-700">
                                  @{user.instagram}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => copyOutreachMessage(user, false)}
                            className={`px-3.5 py-2.5 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5 ${
                              isCopied
                                ? 'bg-[#EBF5F1] text-[#1E5647] border-[#1E5647]/30'
                                : 'bg-white hover:bg-gray-50 text-gray-800 border-gray-200'
                            }`}
                          >
                            {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{isCopied ? 'کپی شد!' : 'کپی پیام'}</span>
                          </button>

                          {tgUrl && (
                            <a
                              href={tgUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => copyOutreachMessage(user, true)}
                              className="px-4 py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-xs font-bold shadow-sm transition-colors flex items-center gap-1.5"
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span>کپی پیام و باز کردن تلگرام</span>
                            </a>
                          )}

                          <button
                            type="button"
                            onClick={() => toggleUserSent(user.id)}
                            className={`px-3 py-2.5 rounded-xl text-xs font-bold transition-colors border ${
                              isSent
                                ? 'bg-white hover:bg-gray-100 text-gray-600 border-gray-200'
                                : 'bg-[#EBF5F1] hover:bg-[#d8ece4] text-[#1E5647] border-[#1E5647]/20'
                            }`}
                          >
                            {isSent ? 'برگرداندن' : 'علامت ارسال‌شده'}
                          </button>
                        </div>
                      </div>

                      <pre className="whitespace-pre-wrap font-sans text-xs text-gray-700 leading-relaxed bg-[#F9F8F6] border border-[#EADFD5] rounded-2xl p-3.5">
                        {messagePreview}
                      </pre>
                    </div>
                  );
                })
              ) : (
                <div className="bg-white rounded-3xl p-12 text-center border border-[#EADFD5] space-y-2">
                  <p className="text-sm font-bold text-gray-700">کاربری با این فیلتر یافت نشد</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* REJECTION REASON MODAL */}
      {rejectingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in text-right">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full space-y-5 border border-[#EADFD5] shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-rose-600" />
                <span>ثبت دلیل رد مدارک {rejectingUser.full_name}</span>
              </h3>
              <button
                onClick={() => setRejectingUser(null)}
                className="p-1 rounded-full text-gray-400 hover:text-gray-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-gray-600 leading-relaxed">
              این دلیل در صفحه پروفایل کاربر به او نمایش داده خواهد شد تا بتواند مدارک اصلاح‌شده را مجدداً بارگذاری کند:
            </p>

            {/* Quick Reason Presets */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-gray-700">دلایل آماده متداول:</label>
              <div className="space-y-1.5">
                {presetReasons.map((reason, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setRejectionReason(reason)}
                    className={`w-full p-2.5 rounded-xl text-xs text-right transition-all border ${
                      rejectionReason === reason
                        ? 'border-rose-500 bg-rose-50 text-rose-900 font-bold'
                        : 'border-gray-200 text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    • {reason}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Reason Textarea */}
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">
                یا متن اختصاصی دلیل رد را بنویسید:
              </label>
              <textarea
                rows={3}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                className="w-full p-3 text-xs bg-[#F9F8F6] border border-gray-200 rounded-xl outline-none focus:border-rose-500 leading-relaxed"
              />
            </div>

            {/* Actions */}
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleConfirmReject}
                className="flex-1 py-3 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl text-xs transition-colors shadow"
              >
                ثبت رد مدارک و اطلاع به کاربر
              </button>
              <button
                type="button"
                onClick={() => setRejectingUser(null)}
                className="py-3 px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl text-xs transition-colors"
              >
                انصراف
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Modal for Large Document Inspection */}
      {previewImage && (
        <div
          onClick={() => setPreviewImage(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in cursor-zoom-out"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-2xl w-full bg-white rounded-3xl overflow-hidden shadow-2xl border border-white/20 p-4 space-y-3 cursor-default"
          >
            <div className="flex items-center justify-between pb-2 border-b border-gray-100">
              <h4 className="text-sm font-bold text-gray-800">{previewImage.title}</h4>
              <button
                onClick={() => setPreviewImage(null)}
                className="p-1 rounded-full text-gray-400 hover:text-gray-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="max-h-[75vh] overflow-hidden rounded-2xl flex items-center justify-center bg-gray-900">
              <img
                src={previewImage.url}
                alt={previewImage.title}
                className="max-h-[75vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
