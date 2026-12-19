import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import MemberCard from '@/components/members/MemberCard';
import VerificationModal from '@/components/modals/VerificationModal';
import HostingRequestModal from '@/components/modals/HostingRequestModal';
import AcceptRequestModal from '@/components/modals/AcceptRequestModal';
import DeclineRequestModal from '@/components/modals/DeclineRequestModal';
import ReviewExperienceModal from '@/components/modals/ReviewExperienceModal';
import IranMap from '@/components/explore/IranMap';
import Footer from '@/components/layout/Footer';
import HomePage from '@/app/page';
import ExplorePage from '@/app/explore/page';
import AdminPage from '@/app/admin/page';
import ProfilePage from '@/app/profile/page';
import RegisterPage from '@/app/register/page';
import RequestsPage from '@/app/requests/page';
import LatestHostingsStories from '@/components/home/LatestHostingsStories';
import { drawFlowerOnCanvas } from '@/components/modals/AdminAvatarFlowerModal';
import { renderCroppedAvatarToCanvas } from '@/components/modals/AvatarCropModal';
import MicrosoftClarity from '@/components/analytics/MicrosoftClarity';
import { AuthProvider } from '@/lib/auth-context';
import { MOCK_PROFILES, INITIAL_REQUESTS } from '@/lib/mock-data';
import { getInteractionCapabilities } from '@/lib/persian-utils';

let mockPathname = '/';
const mockPush = vi.fn();

// Mock Next.js navigation hooks and Script
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
  usePathname: () => mockPathname,
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('next/script', () => ({
  default: ({ id, children }: { id?: string; children?: React.ReactNode }) => (
    <div data-testid={id}>{children}</div>
  ),
}));

const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => {
      store[key] = value.toString();
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      store = {};
    },
  };
})();

Object.defineProperty(window, 'localStorage', {
  value: localStorageMock,
  writable: true,
});

describe('Hamja Components & Core Features Test Suite', () => {
  const sara = MOCK_PROFILES[0]; // Sara Rahimi from Isfahan

  it('renders MemberCard with correct Persian details and badges', () => {
    render(<MemberCard member={sara} />);

    // Name & City
    expect(screen.getByText('سارا رحیمی')).toBeInTheDocument();
    expect(screen.getByText('اصفهان')).toBeInTheDocument();

    // Badges from PDF design
    expect(screen.getByText('آماده میزبانی متقابل')).toBeInTheDocument();
    expect(screen.getByText('هویت تأییدشده')).toBeInTheDocument();

    // Tags
    expect(screen.getByText('#عکاسی')).toBeInTheDocument();
    expect(screen.getByText('#کتاب')).toBeInTheDocument();

    // Bio headline
    expect(
      screen.getByText(/شهرم را از قاب دوربینم به تو نشان می‌دهم/)
    ).toBeInTheDocument();

    // Profile link
    expect(screen.getByText('مشاهده پروفایل')).toBeInTheDocument();
  });

  it('renders VerificationModal with manual national card and selfie uploads for new users', () => {
    render(
      <AuthProvider>
        <VerificationModal isOpen={true} onClose={vi.fn()} />
      </AuthProvider>
    );

    // Modal title & status
    expect(screen.getByText('احراز هویت و عضویت امن')).toBeInTheDocument();
    expect(
      screen.getByText(/صرفاً بارگذاری تصویر کارت ملی و سلفی همراه با کارت ملی/)
    ).toBeInTheDocument();
    expect(screen.getByText(/تصویر کارت ملی یا برگه رهگیری/)).toBeInTheDocument();
    expect(screen.getByText(/تصویر سلفی به همراه کارت ملی/)).toBeInTheDocument();
    expect(screen.getByText('ارسال مدارک جهت بررسی دستی هم‌بام')).toBeInTheDocument();
  });

  it('renders HostingRequestModal and handles stay submission', () => {
    const verifiedUser = {
      ...MOCK_PROFILES[1],
      id: 'verified-test-user-1',
      verification_status: 'approved' as const,
      is_identity_verified: true,
    };
    window.localStorage.setItem('hamja_current_user_clean_v1', JSON.stringify(verifiedUser));

    render(
      <AuthProvider>
        <HostingRequestModal
          isOpen={true}
          onClose={vi.fn()}
          host={sara}
        />
      </AuthProvider>
    );

    expect(
      screen.getByText(`درخواست میزبانی و ارتباط با ${sara.full_name}`)
    ).toBeInTheDocument();
    expect(screen.getByText('تاریخ ورود')).toBeInTheDocument();
    expect(screen.getByText('تاریخ خروج')).toBeInTheDocument();
    expect(screen.getByText('تعداد مهمانان')).toBeInTheDocument();
    expect(screen.getByText('ارسال درخواست میزبانی')).toBeInTheDocument();
  });

  it('renders IranMap with city points and triggers selection', () => {
    const handleSelectCity = vi.fn();
    render(
      <IranMap selectedCity="" onSelectCity={handleSelectCity} />
    );

    expect(screen.getByText('میزبان‌های هم‌بام روی نقشه')).toBeInTheDocument();
    expect(screen.getByText('دریای خزر')).toBeInTheDocument();
    expect(screen.getByText('خلیج فارس')).toBeInTheDocument();

    // City markers
    const isfahanBtn = screen.getByText('اصفهان');
    expect(isfahanBtn).toBeInTheDocument();

    fireEvent.click(isfahanBtn);
    expect(handleSelectCity).toHaveBeenCalledWith('اصفهان');
  });

  it('renders VerificationModal with rejection reason and re-upload form when rejected', () => {
    render(
      <AuthProvider>
        <VerificationModal
          isOpen={true}
          onClose={vi.fn()}
          reason="تصویر کارت ملی ناخواناست و مشخصات به وضوح دیده نمی‌شود."
        />
      </AuthProvider>
    );

    // Should render the alert with reason
    expect(
      screen.getByText(/تصویر کارت ملی ناخواناست و مشخصات به وضوح دیده نمی‌شود/)
    ).toBeInTheDocument();
  });

  it('renders ProfilePage with login prompt when not logged in', () => {
    window.localStorage.clear();
    render(
      <AuthProvider>
        <ProfilePage />
      </AuthProvider>
    );

    expect(screen.getByText('ورود به حساب کاربری هم‌بام')).toBeInTheDocument();
    expect(screen.getByText('ورود / ثبت‌نام در هم‌بام')).toBeInTheDocument();
  });

  it('renders ProfilePage with user details when logged in', async () => {
    const testUser = {
      id: 'test-user-1',
      username: 'testuser',
      full_name: 'کاربر تستی',
      city: 'تهران',
      role: 'both' as const,
      hosting_status: 'ready_for_hosting' as const,
      verification_status: 'approved' as const,
      is_identity_verified: true,
      member_since_year: '۱۴۰۵',
      response_rate_percent: 100,
      hosting_count: 0,
    };

    window.localStorage.setItem('hamja_current_user_clean_v1', JSON.stringify(testUser));
    window.localStorage.setItem('hamja_all_users_clean_v1', JSON.stringify([testUser]));

    render(
      <AuthProvider>
        <ProfilePage />
      </AuthProvider>
    );

    expect(await screen.findByText('کاربر تستی')).toBeInTheDocument();
    expect(screen.getByText('@testuser')).toBeInTheDocument();
    expect(screen.getAllByText('تهران').length).toBeGreaterThan(0);
    expect(screen.getByText('اطلاعات فردی و ارتباطی')).toBeInTheDocument();
  });

  it('renders MemberCard for traveler-only member without mutual hosting badge and with host offer CTA', () => {
    const travelerUser = {
      id: 'traveler-user-1',
      username: 'traveler1',
      full_name: 'کیوان بهرامی',
      city: 'رشت',
      role: 'traveler' as const,
      can_host: false,
      hosting_status: 'not_hosting' as const,
      verification_status: 'approved' as const,
      is_identity_verified: true,
      member_since_year: '۱۴۰۵',
      response_rate_percent: 95,
      hosting_count: 0,
      avatar_url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
      bio_headline: 'عاشق سفر و آشنایی با فرهنگ‌های جدید',
      target_destination: 'شیراز',
      target_travel_dates: 'نیمه اول اردیبهشت',
      target_guests_count: 1,
      interests: ['طبیعت‌گردی', 'عکاسی'],
    };

    render(<MemberCard member={travelerUser} />);

    // Should NOT have mutual hosting badge
    expect(screen.queryByText('آماده میزبانی متقابل')).not.toBeInTheDocument();

    // Should display traveler badge with target destination
    expect(screen.getByText('قصد سفر به شیراز (مشتاق میزبان)')).toBeInTheDocument();
    expect(screen.getByText(/نیمه اول اردیبهشت/)).toBeInTheDocument();

    // CTA should say "پیشنهاد میزبانی" instead of plain view
    expect(screen.getByText('پیشنهاد میزبانی')).toBeInTheDocument();
  });

  it('renders HostingRequestModal in offer_hosting mode with invitation copy', () => {
    const travelerUser = {
      id: 'traveler-user-2',
      username: 'traveler2',
      full_name: 'آرزو مرادی',
      city: 'تهران',
      role: 'traveler' as const,
      can_host: false,
      hosting_status: 'not_hosting' as const,
      verification_status: 'approved' as const,
      is_identity_verified: true,
      member_since_year: '۱۴۰۵',
      response_rate_percent: 100,
      hosting_count: 0,
      avatar_url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
      bio_headline: 'مشتاق دیدن اصفهان زیبا',
      target_destination: 'اصفهان',
    };

    const verifiedUser = {
      ...MOCK_PROFILES[1],
      id: 'verified-test-user-2',
      verification_status: 'approved' as const,
      is_identity_verified: true,
    };
    window.localStorage.setItem('hamja_current_user_clean_v1', JSON.stringify(verifiedUser));

    render(
      <AuthProvider>
        <HostingRequestModal
          isOpen={true}
          onClose={vi.fn()}
          host={travelerUser}
          mode="offer_hosting"
        />
      </AuthProvider>
    );

    expect(
      screen.getByText(`پیشنهاد میزبانی به ${travelerUser.full_name} (دعوت به خانه شما)`)
    ).toBeInTheDocument();
    expect(screen.getByText('ارسال پیشنهاد و دعوت به میزبانی')).toBeInTheDocument();
  });

  it('blocks unverified users in HostingRequestModal from sending requests', () => {
    const unverifiedUser = {
      ...MOCK_PROFILES[1],
      id: 'unverified-test-user',
      verification_status: 'unverified' as const,
      is_identity_verified: false,
    };
    window.localStorage.setItem('hamja_current_user_clean_v1', JSON.stringify(unverifiedUser));

    render(
      <AuthProvider>
        <HostingRequestModal
          isOpen={true}
          onClose={vi.fn()}
          host={sara}
        />
      </AuthProvider>
    );

    expect(screen.getByText('نیاز به تأیید احراز هویت')).toBeInTheDocument();
    expect(
      screen.getByText(/تنها کاربرانی که مدارک هویتی آن‌ها تأیید شده است مجاز به ارسال درخواست یا پیشنهاد میزبانی هستند/)
    ).toBeInTheDocument();
  });

  it('prevents self-requests in HostingRequestModal when user requests themselves', () => {
    const ownUser = {
      id: 'current-user-123',
      username: 'myself',
      full_name: 'من خودم',
      city: 'تهران',
      role: 'host' as const,
      can_host: true,
      hosting_status: 'ready_for_hosting' as const,
      verification_status: 'approved' as const,
      is_identity_verified: true,
      member_since_year: '۱۴۰۵',
      response_rate_percent: 100,
      hosting_count: 1,
      avatar_url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
    };

    window.localStorage.setItem('hamja_current_user_clean_v1', JSON.stringify(ownUser));
    window.localStorage.setItem('hamja_all_users_clean_v1', JSON.stringify([ownUser]));

    render(
      <AuthProvider>
        <HostingRequestModal
          isOpen={true}
          onClose={vi.fn()}
          host={ownUser}
        />
      </AuthProvider>
    );

    expect(screen.getByText('ارسال درخواست به خود امکان‌پذیر نیست')).toBeInTheDocument();
  });

  it('renders IranMap with real dynamic member counts for active cities', () => {
    const testUsers = [
      {
        id: 'u1',
        full_name: 'میزبان ۱',
        city: 'شیراز',
        role: 'host' as const,
        hosting_status: 'ready_for_hosting' as const,
        verification_status: 'approved' as const,
        is_identity_verified: true,
        member_since_year: '۱۴۰۵',
        response_rate_percent: 100,
        hosting_count: 1,
      },
      {
        id: 'u2',
        full_name: 'میزبان ۲',
        city: 'شیراز',
        role: 'both' as const,
        hosting_status: 'ready_for_hosting' as const,
        verification_status: 'approved' as const,
        is_identity_verified: true,
        member_since_year: '۱۴۰۵',
        response_rate_percent: 100,
        hosting_count: 2,
      },
    ];

    render(<IranMap selectedCity="" onSelectCity={vi.fn()} users={testUsers} />);

    // Header should reflect dynamic count
    expect(screen.getByText('۲ عضو در ۱ شهر')).toBeInTheDocument();
  });

  it('renders AcceptRequestModal with address and phone inputs', () => {
    const mockReq = INITIAL_REQUESTS[0];
    const mockUser = MOCK_PROFILES[0];
    render(
      <AcceptRequestModal
        isOpen={true}
        onClose={vi.fn()}
        request={mockReq}
        currentUser={mockUser}
        onConfirm={vi.fn()}
      />
    );

    expect(screen.getByText(`پذیرش درخواست ${mockReq.sender_name}`)).toBeInTheDocument();
    expect(screen.getByText(/شماره تماس مستقیم شما جهت هماهنگی مسافر/)).toBeInTheDocument();
    expect(screen.getByText('تایید نهایی و پذیرش درخواست')).toBeInTheDocument();
  });

  it('renders DeclineRequestModal with preset reasons and confirmation button', () => {
    const mockReq = INITIAL_REQUESTS[0];
    render(
      <DeclineRequestModal
        isOpen={true}
        onClose={vi.fn()}
        request={mockReq}
        onConfirm={vi.fn()}
      />
    );

    expect(screen.getByText(`رد محترمانه درخواست ${mockReq.sender_name}`)).toBeInTheDocument();
    expect(screen.getByText(/در تاریخ‌های انتخابی در سفر هستم/)).toBeInTheDocument();
    expect(screen.getByText('تایید رد درخواست')).toBeInTheDocument();
  });

  it('renders ReviewExperienceModal for rating and tags submission', () => {
    const mockReq = INITIAL_REQUESTS[0];
    render(
      <ReviewExperienceModal
        isOpen={true}
        onClose={vi.fn()}
        request={mockReq}
        reviewerRole="guest"
        onConfirm={vi.fn()}
      />
    );

    expect(screen.getByText(/مهمان شدم · ثبت تجربه اقامت با/)).toBeInTheDocument();
    expect(screen.getByText('امتیاز شما به این تجربه:')).toBeInTheDocument();
    expect(screen.getByText('خوش‌برخورد و صمیمی')).toBeInTheDocument();
    expect(screen.getByText('ثبت تجربه و پایان موفقیت‌آمیز سفر')).toBeInTheDocument();
  });

  it('renders authentic empty state in LatestHostingsStories when no users exist', async () => {
    // Mock global fetch returning no users
    const originalFetch = global.fetch;
    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes('/api/users')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({ success: true, users: [] }),
        });
      }
      if (url.includes('/api/requests')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({ success: true, requests: [] }),
        });
      }
      return Promise.resolve({ ok: false });
    });

    render(<LatestHostingsStories />);

    expect(
      await screen.findByText('داستان‌های میزبانی و دوستی هم‌بام به زودی در اینجا ثبت می‌شوند')
    ).toBeInTheDocument();
    expect(
      screen.getByText('روایت‌های واقعی از اقامت‌های دوطرفه')
    ).toBeInTheDocument();

    global.fetch = originalFetch;
  });

  it('shows hosts of the selected city directly under the map on ExplorePage without switching to list tab', async () => {
    const mockUsers = [
      {
        id: 'host-rasht-1',
        full_name: 'مریم گیلانی',
        city: 'رشت',
        role: 'host' as const,
        can_host: true,
        hosting_status: 'ready_for_hosting' as const,
        verification_status: 'approved' as const,
        is_identity_verified: true,
        member_since_year: '۱۴۰۵',
        response_rate_percent: 100,
        hosting_count: 2,
      },
      {
        id: 'traveler-rasht-1',
        full_name: 'پویا مسافر',
        city: 'رشت',
        role: 'traveler' as const,
        can_host: false,
        hosting_status: 'not_hosting' as const,
        verification_status: 'approved' as const,
        is_identity_verified: true,
        member_since_year: '۱۴۰۵',
        response_rate_percent: 100,
        hosting_count: 0,
      },
    ];

    const originalFetch = global.fetch;
    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes('/api/users')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({ success: true, users: mockUsers }),
        });
      }
      return Promise.resolve({ ok: true, json: async () => ({ success: true }) });
    });

    window.localStorage.setItem('hamja_all_users_clean_v1', JSON.stringify(mockUsers));
    Element.prototype.scrollIntoView = vi.fn();

    render(
      <AuthProvider>
        <ExplorePage />
      </AuthProvider>
    );

    // Switch to mobile Map tab
    fireEvent.click(screen.getByText('نقشه تعاملی ایران'));

    // Before picking a city, helper prompt appears under the map
    expect(
      screen.getByText(/برای مشاهده میزبان‌های هر شهر، روی نام آن شهر در نقشه بالا ضربه بزنید/)
    ).toBeInTheDocument();

    // Select Rasht on the map
    fireEvent.click(await screen.findByTitle(/رشت \(گیلان\)/));

    // Hosts section directly under the map appears with the Rasht host and NOT the traveler-only user
    expect(screen.getByText('میزبان‌های شهر رشت')).toBeInTheDocument();
    expect(screen.getAllByText('مریم گیلانی').length).toBeGreaterThan(0);

    global.fetch = originalFetch;
  });

  it('renders Fouladshahr and Zirab on IranMap and puts unknown city names in other cities row', () => {
    const testUsers = [
      {
        id: 'h-foulad',
        full_name: 'میزبان فولادشهر',
        city: 'فولادشهر',
        role: 'host' as const,
        can_host: true,
        hosting_status: 'ready_for_hosting' as const,
        verification_status: 'unverified' as const,
        is_identity_verified: false,
        member_since_year: '۱۴۰۵',
        response_rate_percent: 100,
        hosting_count: 0,
      },
      {
        id: 'h-custom',
        full_name: 'میزبان تست',
        city: 'شهر تستی',
        role: 'host' as const,
        can_host: true,
        hosting_status: 'ready_for_hosting' as const,
        verification_status: 'unverified' as const,
        is_identity_verified: false,
        member_since_year: '۱۴۰۵',
        response_rate_percent: 100,
        hosting_count: 0,
      },
    ];

    render(<IranMap selectedCity="" onSelectCity={vi.fn()} users={testUsers} />);

    expect(screen.getByText('فولادشهر')).toBeInTheDocument();
    expect(screen.getByText('سایر شهرها:')).toBeInTheDocument();
    expect(screen.getByText('شهر تستی')).toBeInTheDocument();
  });

  it('renders Footer with official Instagram and email contact links', () => {
    render(<Footer />);

    const instagramLinks = screen.getAllByRole('link', { name: /اینستاگرام هم‌بام|@hambam\.ir/i });
    expect(instagramLinks.length).toBeGreaterThan(0);
    instagramLinks.forEach((link) => {
      expect(link).toHaveAttribute('href', 'https://www.instagram.com/hambam.ir/');
    });

    const emailLinks = screen.getAllByRole('link', { name: /ایمیل هم‌بام|hambamclub@gmail\.com/i });
    expect(emailLinks.length).toBeGreaterThan(0);
    emailLinks.forEach((link) => {
      expect(link).toHaveAttribute('href', 'mailto:hambamclub@gmail.com');
    });
  });

  it('shows hosting requests, completion statuses, and both parties reviews in AdminPage', async () => {
    const mutualReviewsPayload = JSON.stringify({
      type: 'completed_reviews',
      guest_review: {
        rating: 5,
        comment: 'میزبانی فوق‌العاده و خانه بسیار تمیز بود.',
        tags: ['خوش‌برخورد'],
        reviewer_name: 'علی رضایی',
        completed_at: '2026-11-28T10:00:00.000Z',
      },
      host_review: {
        rating: 4,
        comment: 'مهمان بسیار منظم و محترمی بودند.',
        tags: ['منظم'],
        reviewer_name: 'سارا رحیمی',
        completed_at: '2026-11-29T12:00:00.000Z',
      },
    });

    const mockRequests = [
      {
        id: 'req-completed-1',
        sender_id: 'guest-1',
        sender_name: 'علی رضایی',
        sender_city: 'تهران',
        receiver_id: 'host-1',
        receiver_name: 'سارا رحیمی',
        receiver_city: 'اصفهان',
        request_type: 'stay_request' as const,
        start_date: '1405/09/10',
        end_date: '1405/09/12',
        guest_count: 1,
        message: 'سلام سارا جان، برای دو روز مهمان اصفهان هستم.',
        status: 'completed' as const,
        host_response_note: mutualReviewsPayload,
        created_at: '2026-11-25T09:00:00.000Z',
      },
      {
        id: 'req-pending-2',
        sender_id: 'host-2',
        sender_name: 'نگار کریمی',
        sender_city: 'شیراز',
        receiver_id: 'guest-2',
        receiver_name: 'پویا حسینی',
        receiver_city: 'رشت',
        request_type: 'host_invitation' as const,
        start_date: '1405/09/20',
        end_date: '1405/09/22',
        guest_count: 2,
        message: 'خوشحال می‌شوم در شیراز میزبان شما باشم.',
        status: 'pending' as const,
        created_at: '2026-11-29T11:00:00.000Z',
      },
    ];

    const originalFetch = global.fetch;
    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes('/api/admin/auth')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({ success: true, authenticated: true }),
        });
      }
      if (url.includes('/api/users')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({ success: true, users: [] }),
        });
      }
      if (url.includes('/api/requests')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({ success: true, requests: mockRequests }),
        });
      }
      return Promise.resolve({ ok: true, json: async () => ({ success: true }) });
    });

    render(
      <AuthProvider>
        <AdminPage />
      </AuthProvider>
    );

    const requestsTab = await screen.findByText(/درخواست‌های میزبانی، وضعیت و نظرات/);
    fireEvent.click(requestsTab);

    // Completed request & both parties' reviews
    expect(await screen.findByText(/سلام سارا جان، برای دو روز مهمان اصفهان هستم/)).toBeInTheDocument();
    expect(screen.getByText('میزبانی فوق‌العاده و خانه بسیار تمیز بود.')).toBeInTheDocument();
    expect(screen.getByText('مهمان بسیار منظم و محترمی بودند.')).toBeInTheDocument();
    expect(screen.getByText('اقامت تکمیل شده است')).toBeInTheDocument();

    // Pending / uncompleted request & status indicator
    expect(screen.getByText(/خوشحال می‌شوم در شیراز میزبان شما باشم/)).toBeInTheDocument();
    expect(screen.getByText('در انتظار پاسخ · هنوز تکمیل نشده')).toBeInTheDocument();
    expect(screen.getByText('اقامت هنوز تکمیل نشده است')).toBeInTheDocument();

    global.fetch = originalFetch;
  });

  it('allows user to temporarily pause and reactivate their account from ProfilePage', async () => {
    const activeUser = {
      ...MOCK_PROFILES[0],
      id: 'pause-test-user-1',
      is_paused: false,
      hosting_status: 'ready_for_hosting' as const,
    };
    window.localStorage.setItem('hamja_current_user_clean_v1', JSON.stringify(activeUser));

    const originalFetch = global.fetch;
    const putPayloads: Record<string, unknown>[] = [];
    let currentMockUser = { ...activeUser };

    global.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.startsWith('/api/users/') && init?.method === 'PUT') {
        const body = JSON.parse(String(init.body || '{}'));
        putPayloads.push(body);
        currentMockUser = { ...currentMockUser, ...body };
        return new Response(JSON.stringify({ user: currentMockUser }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url === '/api/users') {
        return new Response(JSON.stringify({ success: true, users: [currentMockUser] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.startsWith('/api/requests')) {
        return new Response(JSON.stringify({ success: true, requests: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('{}', { status: 200 });
    }) as typeof fetch;

    render(
      <AuthProvider>
        <ProfilePage />
      </AuthProvider>
    );

    const pauseBtn = await screen.findByText('غیرفعال کردن موقت حساب');
    fireEvent.click(pauseBtn);

    expect(
      screen.getByText('آیا مطمئن هستید که می‌خواهید حساب کاربری خود را موقتاً غیرفعال کنید؟')
    ).toBeInTheDocument();

    const confirmBtn = screen.getByText('بله، موقتاً غیرفعال شود');
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(putPayloads.some((p) => p.is_paused === true && p.hosting_status === 'not_hosting')).toBe(true);
    });

    expect(await screen.findByText('پروفایل شما در حالت استراحت موقت قرار دارد')).toBeInTheDocument();

    const reactivateBtns = await screen.findAllByText('فعال‌سازی مجدد حساب');
    fireEvent.click(reactivateBtns[0]);

    await waitFor(() => {
      expect(putPayloads.some((p) => p.is_paused === false && p.hosting_status === 'ready_for_hosting')).toBe(true);
    });

    await waitFor(() => {
      expect(screen.queryByText('پروفایل شما در حالت استراحت موقت قرار دارد')).not.toBeInTheDocument();
    });

    global.fetch = originalFetch;
  });

  it('hides paused members from ExplorePage and IranMap host listings', async () => {
    window.localStorage.removeItem('hamja_current_user_clean_v1');

    const activeMember = {
      ...MOCK_PROFILES[0],
      id: 'active-explore-member',
      full_name: 'نگین فعال',
      city: 'اصفهان',
      is_paused: false,
    };
    const pausedMember = {
      ...MOCK_PROFILES[1],
      id: 'paused-explore-member',
      full_name: 'رامین غیرفعال',
      city: 'فولادشهر',
      role: 'host' as const,
      can_host: true,
      is_paused: true,
    };

    const originalFetch = global.fetch;
    global.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === '/api/users') {
        return new Response(JSON.stringify({ success: true, users: [activeMember, pausedMember] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.startsWith('/api/requests')) {
        return new Response(JSON.stringify({ success: true, requests: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('{}', { status: 200 });
    }) as typeof fetch;

    render(
      <AuthProvider>
        <ExplorePage />
      </AuthProvider>
    );

    expect(await screen.findByText('نگین فعال')).toBeInTheDocument();
    expect(screen.queryByText('رامین غیرفعال')).not.toBeInTheDocument();

    render(<IranMap selectedCity="" onSelectCity={vi.fn()} users={[activeMember, pausedMember]} />);
    expect(screen.queryByText('فولادشهر')).not.toBeInTheDocument();

    global.fetch = originalFetch;
  });

  it('blocks interactions via getInteractionCapabilities and HostingRequestModal when a user is paused', () => {
    const activeHost = {
      ...MOCK_PROFILES[0],
      id: 'cap-active-host',
      verification_status: 'approved' as const,
      is_paused: false,
    };
    const pausedHost = {
      ...MOCK_PROFILES[0],
      id: 'cap-paused-host',
      verification_status: 'approved' as const,
      is_paused: true,
    };
    const activeTraveler = {
      ...MOCK_PROFILES[1],
      id: 'cap-active-traveler',
      verification_status: 'approved' as const,
      role: 'traveler' as const,
      can_host: false,
      is_paused: false,
    };
    const pausedTraveler = {
      ...activeTraveler,
      id: 'cap-paused-traveler',
      is_paused: true,
    };

    const targetPausedCaps = getInteractionCapabilities(activeTraveler, pausedHost);
    expect(targetPausedCaps.canRequestStay).toBe(false);
    expect(targetPausedCaps.canOfferHosting).toBe(false);
    expect(targetPausedCaps.isTargetPaused).toBe(true);

    const selfPausedCaps = getInteractionCapabilities(pausedTraveler, activeHost);
    expect(selfPausedCaps.canRequestStay).toBe(false);
    expect(selfPausedCaps.canOfferHosting).toBe(false);
    expect(selfPausedCaps.isSelfPaused).toBe(true);

    window.localStorage.setItem('hamja_current_user_clean_v1', JSON.stringify(pausedTraveler));
    render(
      <AuthProvider>
        <HostingRequestModal isOpen={true} onClose={vi.fn()} host={activeHost} />
      </AuthProvider>
    );
    expect(screen.getByText('حساب شما موقتاً غیرفعال است')).toBeInTheDocument();
    expect(screen.getByText('مدیریت و فعال‌سازی در پروفایل')).toBeInTheDocument();
  });

  it('loads MicrosoftClarity on public routes and excludes /admin routes', () => {
    mockPathname = '/';
    const { rerender } = render(<MicrosoftClarity projectId="zlofo70qlj" />);
    expect(screen.getByTestId('microsoft-clarity')).toBeInTheDocument();

    const claritySpy = vi.fn();
    (window as unknown as { clarity?: (...args: unknown[]) => void }).clarity = claritySpy;

    mockPathname = '/admin';
    rerender(<MicrosoftClarity projectId="zlofo70qlj" />);
    expect(screen.queryByTestId('microsoft-clarity')).not.toBeInTheDocument();
    expect(claritySpy).toHaveBeenCalledWith('consent', false);

    mockPathname = '/';
    delete (window as unknown as { clarity?: unknown }).clarity;
  });

  it('blocks advancing past Step 1 in RegisterPage when phone number is already registered', async () => {
    window.localStorage.clear();
    const originalFetch = global.fetch;
    const originalAlert = window.alert;
    window.alert = vi.fn();

    global.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === '/api/auth/check-availability') {
        return new Response(
          JSON.stringify({
            success: true,
            usernameTaken: false,
            usernameError: null,
            phoneValid: true,
            phoneTaken: true,
            phoneError: 'این شماره موبایل قبلاً در هم‌بام ثبت شده است.',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url === '/api/users') {
        return new Response(JSON.stringify({ success: true, users: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url === '/api/auth/me') {
        return new Response(JSON.stringify({ authenticated: false, code: 'SESSION_REQUIRED' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('{}', { status: 200 });
    }) as typeof fetch;

    render(
      <AuthProvider>
        <RegisterPage />
      </AuthProvider>
    );

    fireEvent.change(screen.getByPlaceholderText('sara_1405'), {
      target: { value: 'new_user_1' },
    });
    fireEvent.change(screen.getByPlaceholderText('••••••••'), {
      target: { value: 'pass1234' },
    });
    fireEvent.change(screen.getByPlaceholderText('09123456789'), {
      target: { value: '09121112233' },
    });

    expect(
      await screen.findByText('این شماره موبایل قبلاً در هم‌بام ثبت شده است.')
    ).toBeInTheDocument();
    expect(screen.getByText('ورود به حساب کاربری با همین شماره')).toBeInTheDocument();

    fireEvent.click(screen.getByText('مرحله بعد: مشخصات فردی'));

    await waitFor(() => {
      expect(window.alert).toHaveBeenCalled();
    });
    // Still on Step 1
    expect(screen.getByText('گام ۱ از ۵')).toBeInTheDocument();

    global.fetch = originalFetch;
    window.alert = originalAlert;
  });

  it('allows logged-in users to upload or change their avatar from ProfilePage and EditProfileModal', async () => {
    const userWithoutPhoto = {
      id: 'user-no-avatar',
      username: 'noavatar_user',
      full_name: 'بهرام حسینی',
      city: 'تهران',
      role: 'both' as const,
      hosting_status: 'ready_for_hosting' as const,
      verification_status: 'approved' as const,
      is_identity_verified: true,
      avatar_url: '/images/default-avatar.png',
      member_since_year: '۱۴۰۵',
      response_rate_percent: 100,
      hosting_count: 0,
    };

    window.localStorage.setItem('hamja_current_user_clean_v1', JSON.stringify(userWithoutPhoto));
    window.localStorage.setItem('hamja_all_users_clean_v1', JSON.stringify([userWithoutPhoto]));

    const originalFetch = global.fetch;
    const putPayloads: Record<string, unknown>[] = [];
    let currentMockUser = { ...userWithoutPhoto };

    global.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === '/api/auth/me') {
        return new Response(JSON.stringify({ authenticated: true, user: currentMockUser }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.startsWith('/api/users/') && init?.method === 'PUT') {
        const body = JSON.parse(String(init.body || '{}'));
        putPayloads.push(body);
        currentMockUser = { ...currentMockUser, ...body };
        return new Response(JSON.stringify({ success: true, user: currentMockUser }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url === '/api/users') {
        return new Response(JSON.stringify({ success: true, users: [currentMockUser] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.startsWith('/api/requests')) {
        return new Response(JSON.stringify({ success: true, requests: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('{}', { status: 200 });
    }) as typeof fetch;

    render(
      <AuthProvider>
        <ProfilePage />
      </AuthProvider>
    );

    const quickUploadInput = await screen.findByLabelText('تغییر سریع عکس پروفایل');
    const file1 = new File(['dummy-image-bytes'], 'avatar1.png', { type: 'image/png' });
    fireEvent.change(quickUploadInput, { target: { files: [file1] } });

    expect(await screen.findByText('تنظیم کادر و برش عکس پروفایل')).toBeInTheDocument();
    expect(
      screen.getByText(/لطفاً تصویر انتخابی با رعایت شئونات اسلامی \(پوشش مناسب و داشتن روسری برای بانوان\) باشد/)
    ).toBeInTheDocument();
    fireEvent.click(screen.getByText('تایید و ذخیره عکس'));

    await waitFor(() => {
      expect(
        putPayloads.some(
          (p) => typeof p.avatar_url === 'string' && p.avatar_url.startsWith('data:image/png;base64,')
        )
      ).toBe(true);
    });

    // Also open EditProfileModal and verify avatar section is present
    fireEvent.click(screen.getByText('ویرایش مشخصات'));
    expect(await screen.findByText('عکس پروفایل شما')).toBeInTheDocument();
    expect(screen.getByLabelText('آپلود عکس پروفایل در مودال ویرایش')).toBeInTheDocument();

    global.fetch = originalFetch;
  });

  it('shows unverified-recipient notice in HostingRequestModal and RequestsPage when a verified user requests an unverified user', async () => {
    const maryamVerified = {
      ...MOCK_PROFILES[0],
      id: 'maryam-verified-1',
      full_name: 'مریم رضایی',
      username: 'maryam_v',
      verification_status: 'approved' as const,
      is_identity_verified: true,
    };
    const mohsenUnverified = {
      ...MOCK_PROFILES[1],
      id: 'mohsen-unverified-1',
      full_name: 'محسن کریمی',
      username: 'mohsen_u',
      verification_status: 'unverified' as const,
      is_identity_verified: false,
    };

    window.localStorage.setItem('hamja_current_user_clean_v1', JSON.stringify(maryamVerified));
    window.localStorage.setItem(
      'hamja_all_users_clean_v1',
      JSON.stringify([maryamVerified, mohsenUnverified])
    );

    const originalFetch = global.fetch;
    global.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === '/api/auth/me') {
        return new Response(JSON.stringify({ authenticated: true, user: maryamVerified }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url === '/api/users') {
        return new Response(
          JSON.stringify({ success: true, users: [maryamVerified, mohsenUnverified] }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.startsWith('/api/requests')) {
        return new Response(
          JSON.stringify({
            success: true,
            requests: [
              {
                id: 'req-maryam-to-mohsen',
                sender_id: maryamVerified.id,
                sender_name: maryamVerified.full_name,
                sender_city: maryamVerified.city,
                receiver_id: mohsenUnverified.id,
                receiver_name: mohsenUnverified.full_name,
                receiver_city: mohsenUnverified.city,
                start_date: '1405/10/10',
                end_date: '1405/10/12',
                guest_count: 1,
                message: 'سلام محسن جان',
                status: 'pending',
                request_type: 'stay_request',
                created_at: new Date().toISOString(),
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('{}', { status: 200 });
    }) as typeof fetch;

    const { unmount } = render(
      <AuthProvider>
        <HostingRequestModal
          isOpen={true}
          onClose={vi.fn()}
          host={mohsenUnverified}
          mode="request_stay"
        />
      </AuthProvider>
    );

    expect(screen.getByText('کاربر مقابل هنوز احراز هویت نشده است')).toBeInTheDocument();
    expect(
      screen.getByText(/پس از احراز هویت می‌تواند درخواستتان را تأیید یا رد کند/)
    ).toBeInTheDocument();
    unmount();

    render(
      <AuthProvider>
        <RequestsPage />
      </AuthProvider>
    );

    expect(await screen.findByText('کاربر مقابل هنوز احراز هویت نشده است')).toBeInTheDocument();
    expect(
      screen.getByText(/محسن کریمی پس از تکمیل احراز هویت می‌تواند درخواست شما را تأیید یا رد کند/)
    ).toBeInTheDocument();

    global.fetch = originalFetch;
  });

  it('renders HomePage with SEO H1 brand heading, H2 headings with هم‌بام, and span keywords', async () => {
    window.localStorage.clear();
    const originalFetch = global.fetch;
    global.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === '/api/users') {
        return new Response(JSON.stringify({ success: true, users: MOCK_PROFILES }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.startsWith('/api/requests')) {
        return new Response(JSON.stringify({ success: true, requests: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('{}', { status: 200 });
    }) as typeof fetch;

    const { container } = render(
      <AuthProvider>
        <HomePage />
      </AuthProvider>
    );

    const h1s = container.querySelectorAll('h1');
    expect(h1s.length).toBe(1);
    expect(h1s[0].textContent).toContain('هم‌بام');
    expect(h1s[0].querySelectorAll('span').length).toBeGreaterThanOrEqual(2);

    const h2Texts = Array.from(container.querySelectorAll('h2')).map((el) => el.textContent || '');
    expect(h2Texts.some((t) => t.includes('سه قدم تا یک آشنایی تازه در هم‌بام'))).toBe(true);
    expect(h2Texts.some((t) => t.includes('با خیال راحت درِ خانه را در هم‌بام باز کن'))).toBe(true);
    expect(h2Texts.some((t) => t.includes('شاید دوست بعدی‌ات در هم‌بام همین‌جاست'))).toBe(true);
    expect(h2Texts.some((t) => t.includes('در کدام شهرها میزبان هم‌بام داریم؟'))).toBe(true);
    expect(h2Texts.some((t) => t.includes('خانه تو، مقصد بعدی یک دوست در هم‌بام'))).toBe(true);

    global.fetch = originalFetch;
  });

  it('displays modesty notice inside crop flow, opens VerificationModal on unverified badge click, and places deactivation at bottom of ProfilePage', async () => {
    const testUser = {
      ...MOCK_PROFILES[0],
      id: 'modesty-notice-user-1',
      verification_status: 'unverified' as const,
      is_identity_verified: false,
      about_me: 'متن درباره من برای تست ترتیب بخش‌ها',
    };
    window.localStorage.setItem('hamja_current_user_clean_v1', JSON.stringify(testUser));
    window.localStorage.setItem('hamja_all_users_clean_v1', JSON.stringify([testUser]));

    const originalFetch = global.fetch;
    global.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === '/api/auth/me') {
        return new Response(JSON.stringify({ authenticated: true, user: testUser }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url === '/api/users') {
        return new Response(JSON.stringify({ success: true, users: [testUser] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.startsWith('/api/requests')) {
        return new Response(JSON.stringify({ success: true, requests: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url === '/api/auth/check-availability') {
        return new Response(
          JSON.stringify({
            success: true,
            usernameTaken: false,
            usernameError: null,
            phoneValid: true,
            phoneTaken: false,
            phoneError: null,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('{}', { status: 200 });
    }) as typeof fetch;

    const { unmount, container } = render(
      <AuthProvider>
        <ProfilePage />
      </AuthProvider>
    );

    // Modesty notice is NOT permanently displayed on the profile card and no pre-pick modal appears on click
    await screen.findByLabelText('تغییر عکس پروفایل');
    expect(
      screen.queryByText(/رعایت شئونات اسلامی \(پوشش مناسب و داشتن روسری برای بانوان\)/)
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('تغییر عکس پروفایل'));
    expect(screen.queryByText('متوجه شدم، انتخاب عکس')).not.toBeInTheDocument();

    // Deactivation section appears AFTER "درباره من" at the bottom of the profile card
    const html = container.innerHTML;
    expect(html.indexOf('درباره من:')).toBeGreaterThan(-1);
    expect(html.indexOf('وضعیت فعالیت حساب (میزبان و مهمان)')).toBeGreaterThan(
      html.indexOf('درباره من:')
    );

    // Clicking "احراز هویت نشده" badge opens VerificationModal
    fireEvent.click(screen.getByRole('button', { name: 'احراز هویت نشده' }));
    expect(await screen.findByText('احراز هویت و عضویت امن')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('بستن'));

    fireEvent.click(screen.getByText('ویرایش مشخصات'));
    expect(
      await screen.findByText(/تصویر انتخابی با رعایت شئونات اسلامی \(پوشش مناسب و داشتن روسری برای بانوان\) باشد/)
    ).toBeInTheDocument();
    unmount();

    window.localStorage.clear();
    render(
      <AuthProvider>
        <RegisterPage />
      </AuthProvider>
    );

    window.scrollTo = vi.fn();
    fireEvent.change(screen.getByPlaceholderText('sara_1405'), {
      target: { value: 'sara_modesty_test' },
    });
    fireEvent.change(screen.getByPlaceholderText('••••••••'), {
      target: { value: 'pass1234' },
    });
    fireEvent.change(screen.getByPlaceholderText('09123456789'), {
      target: { value: '09127778899' },
    });

    fireEvent.click(screen.getByText('مرحله بعد: مشخصات فردی'));

    expect(
      await screen.findByText(/عکسی با رعایت شئونات اسلامی \(پوشش مناسب و داشتن روسری برای بانوان\) انتخاب کنید/)
    ).toBeInTheDocument();

    global.fetch = originalFetch;
  });

  it('opens AdminAvatarFlowerModal from AdminPage, adjusts large flower, and draws flower on canvas', async () => {
    const targetUser = {
      ...MOCK_PROFILES[0],
      id: 'flower-target-1',
      full_name: 'نازنین احمدی',
    };

    const originalFetch = global.fetch;
    global.fetch = vi.fn(async (url: string) => {
      if (url.includes('/api/admin/auth')) {
        return new Response(JSON.stringify({ success: true, authenticated: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('/api/users')) {
        return new Response(JSON.stringify({ success: true, users: [targetUser] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('/api/requests')) {
        return new Response(JSON.stringify({ success: true, requests: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ success: true }), { status: 200 });
    }) as typeof fetch;

    render(
      <AuthProvider>
        <AdminPage />
      </AuthProvider>
    );

    const openFlowerBtn = await screen.findByText('افزودن گل روی عکس');
    fireEvent.click(openFlowerBtn);

    expect(await screen.findByText('افزودن گل روی عکس پروفایل «نازنین احمدی»')).toBeInTheDocument();
    expect(screen.getByText('38٪')).toBeInTheDocument();

    fireEvent.click(screen.getByText('خیلی بزرگ'));
    expect(screen.getByText('56٪')).toBeInTheDocument();

    fireEvent.click(screen.getByText('افزودن گل دیگر'));
    expect(screen.getByText(/تعداد گل‌های قرار داده شده: 2/)).toBeInTheDocument();

    const mockCtx = {
      save: vi.fn(),
      restore: vi.fn(),
      translate: vi.fn(),
      rotate: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      bezierCurveTo: vi.fn(),
      lineTo: vi.fn(),
      closePath: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      arc: vi.fn(),
      createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
      shadowColor: '',
      shadowBlur: 0,
      shadowOffsetX: 0,
      shadowOffsetY: 0,
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 0,
    } as unknown as CanvasRenderingContext2D;

    drawFlowerOnCanvas(mockCtx, 200, 140, 180, -10, 'pink');
    expect(mockCtx.beginPath).toHaveBeenCalled();
    expect(mockCtx.fill).toHaveBeenCalled();

    global.fetch = originalFetch;
  });

  it('opens VerificationModal from first two TrustSafetyShowcase cards on HomePage when user is not verified', async () => {
    window.localStorage.clear();
    const unverifiedUser = {
      ...MOCK_PROFILES[0],
      id: 'home-unverified-1',
      verification_status: 'unverified' as const,
      is_identity_verified: false,
    };
    let activeMockUser: typeof MOCK_PROFILES[0] = unverifiedUser;
    window.localStorage.setItem('hamja_current_user_clean_v1', JSON.stringify(unverifiedUser));

    const originalFetch = global.fetch;
    global.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === '/api/auth/me') {
        return new Response(JSON.stringify({ authenticated: true, user: activeMockUser }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url === '/api/users') {
        return new Response(JSON.stringify({ success: true, users: [activeMockUser] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.startsWith('/api/requests')) {
        return new Response(JSON.stringify({ success: true, requests: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('{}', { status: 200 });
    }) as typeof fetch;

    const { unmount } = render(
      <AuthProvider>
        <HomePage />
      </AuthProvider>
    );

    const card1 = await screen.findByRole('button', { name: 'احراز هویت سلفی با کارت ملی' });
    fireEvent.click(card1);
    expect(await screen.findByText('احراز هویت و عضویت امن')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('بستن'));

    const card2 = screen.getByRole('button', { name: 'ثبت کد ملی و مدارک شناسایی' });
    fireEvent.click(card2);
    expect(await screen.findByText('احراز هویت و عضویت امن')).toBeInTheDocument();
    unmount();

    // When verified, the first two cards should not act as verification triggers
    const verifiedUser = {
      ...unverifiedUser,
      verification_status: 'approved' as const,
      is_identity_verified: true,
    };
    activeMockUser = verifiedUser;
    window.localStorage.setItem('hamja_current_user_clean_v1', JSON.stringify(verifiedUser));
    render(
      <AuthProvider>
        <HomePage />
      </AuthProvider>
    );
    await waitFor(() => {
      expect(screen.queryByText('شروع احراز هویت')).not.toBeInTheDocument();
    });
    expect(
      screen.queryByRole('button', { name: 'احراز هویت سلفی با کارت ملی' })
    ).not.toBeInTheDocument();

    global.fetch = originalFetch;
  });

  it('toggles password visibility with eye icon on both Register and Login forms', async () => {
    window.localStorage.clear();
    const originalFetch = global.fetch;
    global.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === '/api/users') {
        return new Response(JSON.stringify({ success: true, users: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url === '/api/auth/me') {
        return new Response(JSON.stringify({ authenticated: false }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('{}', { status: 200 });
    }) as typeof fetch;

    render(
      <AuthProvider>
        <RegisterPage />
      </AuthProvider>
    );

    const regPasswordInput = screen.getByPlaceholderText('••••••••') as HTMLInputElement;
    expect(regPasswordInput.type).toBe('password');
    fireEvent.click(screen.getByLabelText('نمایش رمز عبور ثبت‌نام'));
    expect(regPasswordInput.type).toBe('text');
    fireEvent.click(screen.getByLabelText('مخفی کردن رمز عبور ثبت‌نام'));
    expect(regPasswordInput.type).toBe('password');

    // Switch to Login tab
    fireEvent.click(screen.getByRole('button', { name: 'ورود به حساب' }));
    const loginPasswordInput = screen.getByPlaceholderText('••••••••') as HTMLInputElement;
    expect(loginPasswordInput.type).toBe('password');
    fireEvent.click(screen.getByLabelText('نمایش رمز عبور ورود'));
    expect(loginPasswordInput.type).toBe('text');
    fireEvent.click(screen.getByLabelText('مخفی کردن رمز عبور ورود'));
    expect(loginPasswordInput.type).toBe('password');

    global.fetch = originalFetch;
  });

  it('renders cropped, zoomed, and rotated avatar to canvas cleanly via renderCroppedAvatarToCanvas', () => {
    const mockCtx = {
      save: vi.fn(),
      restore: vi.fn(),
      fillRect: vi.fn(),
      translate: vi.fn(),
      rotate: vi.fn(),
      scale: vi.fn(),
      drawImage: vi.fn(),
      fillStyle: '',
    } as unknown as CanvasRenderingContext2D;

    const fakeImg = {} as CanvasImageSource;
    renderCroppedAvatarToCanvas(
      mockCtx,
      fakeImg,
      {
        offsetX: 18,
        offsetY: -12,
        zoom: 1.5,
        rotation: 90,
        flipX: true,
        stageSize: 300,
        naturalWidth: 1200,
        naturalHeight: 800,
      },
      512
    );

    expect(mockCtx.translate).toHaveBeenCalled();
    expect(mockCtx.rotate).toHaveBeenCalledWith(Math.PI / 2);
    expect(mockCtx.scale).toHaveBeenCalledWith(-1, 1);
    expect(mockCtx.drawImage).toHaveBeenCalled();
  });

  it('orders Featured Members above Three Steps, puts View All Members at list end, and hides signup prompts when logged in', async () => {
    window.localStorage.clear();
    const originalFetch = global.fetch;

    const loggedUser = {
      ...MOCK_PROFILES[0],
      id: 'home-logged-user-1',
      full_name: 'مائده رضایی',
    };

    let currentAuth = false;
    global.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === '/api/auth/me') {
        if (currentAuth) {
          return new Response(JSON.stringify({ authenticated: true, user: loggedUser }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        return new Response(JSON.stringify({ authenticated: false, code: 'SESSION_REQUIRED' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url === '/api/users') {
        return new Response(JSON.stringify({ success: true, users: MOCK_PROFILES }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.startsWith('/api/requests')) {
        return new Response(JSON.stringify({ success: true, requests: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('{}', { status: 200 });
    }) as typeof fetch;

    // 1. Logged-out render
    const { container, unmount } = render(
      <AuthProvider>
        <HomePage />
      </AuthProvider>
    );

    await screen.findByText(MOCK_PROFILES[0].full_name);

    const html = container.innerHTML;
    const featuredIdx = html.indexOf('شاید دوست بعدی‌ات در');
    const threeStepsIdx = html.indexOf('سه قدم تا یک آشنایی تازه در');
    const firstMemberIdx = html.indexOf(MOCK_PROFILES[0].full_name);
    const viewAllIdx = html.indexOf('مشاهده همه اعضا');

    expect(featuredIdx).toBeGreaterThan(-1);
    expect(threeStepsIdx).toBeGreaterThan(-1);
    expect(featuredIdx).toBeLessThan(threeStepsIdx);
    expect(viewAllIdx).toBeGreaterThan(firstMemberIdx);
    expect(viewAllIdx).toBeLessThan(threeStepsIdx);

    expect(screen.getByText('عضویت رایگان در هم‌بام')).toBeInTheDocument();
    expect(screen.getByText(/برای دیدن پروفایل کامل و پیام‌رسانی، عضو/)).toBeInTheDocument();
    expect(screen.getByText(/شروع عضویت رایگان/)).toBeInTheDocument();
    unmount();

    // 2. Logged-in render
    currentAuth = true;
    window.localStorage.setItem('hamja_current_user_clean_v1', JSON.stringify(loggedUser));
    render(
      <AuthProvider>
        <HomePage />
      </AuthProvider>
    );

    await screen.findByText('مشاهده همه اعضا');
    expect(screen.queryByText('عضویت رایگان در هم‌بام')).not.toBeInTheDocument();
    expect(screen.queryByText(/برای دیدن پروفایل کامل و پیام‌رسانی/)).not.toBeInTheDocument();
    expect(screen.queryByText(/شروع عضویت رایگان/)).not.toBeInTheDocument();

    global.fetch = originalFetch;
  });

  it('lazy loads members 10 at a time in ExplorePage via IntersectionObserver and load-more button', async () => {
    window.localStorage.clear();
    const manyUsers = Array.from({ length: 25 }, (_, i) => ({
      ...MOCK_PROFILES[i % MOCK_PROFILES.length],
      id: `lazy-user-${i + 1}`,
      username: `lazy_user_${i + 1}`,
      full_name: `کاربر تست شماره ${i + 1}`,
      is_paused: false,
    }));

    const originalFetch = global.fetch;
    const originalIO = global.IntersectionObserver;

    let ioCallback: IntersectionObserverCallback | null = null;
    class MockIntersectionObserver implements IntersectionObserver {
      readonly root: Element | Document | null = null;
      readonly rootMargin: string = '';
      readonly thresholds: ReadonlyArray<number> = [];
      constructor(cb: IntersectionObserverCallback) {
        ioCallback = cb;
      }
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords(): IntersectionObserverEntry[] {
        return [];
      }
    }
    global.IntersectionObserver = MockIntersectionObserver as unknown as typeof IntersectionObserver;

    global.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === '/api/users') {
        return new Response(JSON.stringify({ success: true, users: manyUsers }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url === '/api/auth/me') {
        return new Response(JSON.stringify({ authenticated: false, code: 'SESSION_REQUIRED' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('{}', { status: 200 });
    }) as typeof fetch;

    render(
      <AuthProvider>
        <ExplorePage />
      </AuthProvider>
    );

    // Initially loads first 10 members only
    expect(await screen.findByText('کاربر تست شماره 1')).toBeInTheDocument();
    expect(screen.getByText('کاربر تست شماره 10')).toBeInTheDocument();
    expect(screen.queryByText('کاربر تست شماره 11')).not.toBeInTheDocument();
    expect(screen.getByText('نمایش ۱۰ از ۲۵ عضو')).toBeInTheDocument();

    // Trigger IntersectionObserver -> loads next 10 (total 20)
    expect(ioCallback).not.toBeNull();
    ioCallback!(
      [{ isIntersecting: true } as IntersectionObserverEntry],
      {} as IntersectionObserver
    );

    expect(await screen.findByText('کاربر تست شماره 20')).toBeInTheDocument();
    expect(screen.queryByText('کاربر تست شماره 21')).not.toBeInTheDocument();
    expect(screen.getByText('نمایش ۲۰ از ۲۵ عضو')).toBeInTheDocument();

    // Click fallback button -> loads remaining 5 (total 25)
    fireEvent.click(screen.getByRole('button', { name: /نمایش ۵ عضو بعدی/ }));
    expect(await screen.findByText('کاربر تست شماره 25')).toBeInTheDocument();
    expect(screen.getByText('همه اعضای این فهرست نمایش داده شدند')).toBeInTheDocument();

    global.IntersectionObserver = originalIO;
    global.fetch = originalFetch;
  });

  it('redirects unauthenticated users to login page when clicking verification cards and opens Login tab via ?tab=login', async () => {
    window.localStorage.clear();
    mockPush.mockClear();

    const originalFetch = global.fetch;
    global.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === '/api/auth/me') {
        return new Response(JSON.stringify({ authenticated: false, code: 'SESSION_REQUIRED' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url === '/api/users') {
        return new Response(JSON.stringify({ success: true, users: MOCK_PROFILES }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('{}', { status: 200 });
    }) as typeof fetch;

    const { unmount } = render(
      <AuthProvider>
        <HomePage />
      </AuthProvider>
    );

    const card1 = await screen.findByRole('button', { name: 'احراز هویت سلفی با کارت ملی' });
    fireEvent.click(card1);
    expect(mockPush).toHaveBeenCalledWith('/register?tab=login');
    expect(screen.queryByText('احراز هویت و عضویت امن')).not.toBeInTheDocument();

    const card2 = screen.getByRole('button', { name: 'ثبت کد ملی و مدارک شناسایی' });
    fireEvent.click(card2);
    expect(mockPush).toHaveBeenCalledTimes(2);
    expect(mockPush).toHaveBeenLastCalledWith('/register?tab=login');
    unmount();

    // Verify RegisterPage opens login tab automatically when ?tab=login is in URL
    const originalUrl = window.location.href;
    window.history.replaceState({}, '', '/register?tab=login');
    render(
      <AuthProvider>
        <RegisterPage />
      </AuthProvider>
    );
    expect(await screen.findByText('ورود به حساب کاربری هم‌بام')).toBeInTheDocument();
    window.history.replaceState({}, '', originalUrl);

    global.fetch = originalFetch;
  });
});

