import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import HostingRequestModal from '@/components/modals/HostingRequestModal';
import AcceptRequestModal from '@/components/modals/AcceptRequestModal';
import DeclineRequestModal from '@/components/modals/DeclineRequestModal';
import ReviewExperienceModal from '@/components/modals/ReviewExperienceModal';
import { parseStoryFromRequest } from '@/components/home/LatestHostingsStories';
import { AuthProvider } from '@/lib/auth-context';
import { getInteractionCapabilities } from '@/lib/persian-utils';
import { UserProfile, HostingRequest } from '@/types/database';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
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

describe('Hambam Multi-User Real-world Scenarios Test Suite', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  // User 1: Host in Shiraz
  const hostUser: UserProfile = {
    id: 'user-arash-shiraz',
    full_name: 'آرش قوامی',
    username: 'arash_shiraz',
    city: 'شیراز',
    role: 'host',
    can_host: true,
    hosting_status: 'ready_for_hosting',
    verification_status: 'approved',
    is_identity_verified: true,
    member_since_year: '۱۴۰۵',
    response_rate_percent: 100,
    hosting_count: 5,
    bio_headline: 'معمار و دوستدار شعر در بافت سنتی شیراز',
    interests: ['معماری', 'عکاسی'],
  };

  // User 2: Traveler from Tehran
  const travelerUser: UserProfile = {
    id: 'user-pouya-traveler',
    full_name: 'پویا کمالی',
    username: 'pouya_traveler',
    city: 'تهران',
    role: 'traveler',
    can_host: false,
    hosting_status: 'not_hosting',
    verification_status: 'approved',
    is_identity_verified: true,
    member_since_year: '۱۴۰۵',
    response_rate_percent: 100,
    hosting_count: 0,
    target_destination: 'شیراز',
    target_travel_dates: 'اردیبهشت ۱۴۰۵',
    target_guests_count: 1,
    bio_headline: 'کوله‌گرد مشتاق تجربه میزبانی‌های بومی',
    interests: ['تکنولوژی', 'کتاب'],
  };

  // Sample Request between Traveler and Host
  const sampleRequest: HostingRequest = {
    id: 'req-test-123',
    sender_id: travelerUser.id,
    sender_name: travelerUser.full_name,
    sender_city: travelerUser.city,
    receiver_id: hostUser.id,
    receiver_name: hostUser.full_name,
    receiver_city: hostUser.city,
    start_date: '1405/02/10',
    end_date: '1405/02/14',
    guest_count: 1,
    message: 'درود آرش عزیز، مشتاق اقامت در شیراز زیبا هستم.',
    status: 'pending',
    request_type: 'stay_request',
    created_at: new Date().toISOString(),
  };

  it('Scenario 1: Verified traveler sends stay request to host in Shiraz', () => {
    window.localStorage.setItem('hamja_current_user_clean_v1', JSON.stringify(travelerUser));
    const handleClose = vi.fn();

    render(
      <AuthProvider>
        <HostingRequestModal
          isOpen={true}
          onClose={handleClose}
          host={hostUser}
          mode="request_stay"
        />
      </AuthProvider>
    );

    expect(screen.getByText(`درخواست میزبانی و ارتباط با ${hostUser.full_name}`)).toBeInTheDocument();
    expect(screen.getByText(new RegExp(`میزبان در ${hostUser.city}`))).toBeInTheDocument();
    expect(screen.getByText('تاریخ ورود')).toBeInTheDocument();
    expect(screen.getByText('تاریخ خروج')).toBeInTheDocument();
    expect(screen.getByText('ارسال درخواست میزبانی')).toBeInTheDocument();
  });

  it('Scenario 2: Host accepts stay request and provides phone & exact address', () => {
    const handleConfirm = vi.fn().mockResolvedValue(undefined);
    const handleClose = vi.fn();

    render(
      <AcceptRequestModal
        isOpen={true}
        onClose={handleClose}
        request={sampleRequest}
        currentUser={hostUser}
        onConfirm={handleConfirm}
      />
    );

    expect(screen.getByText(`پذیرش درخواست ${sampleRequest.sender_name}`)).toBeInTheDocument();
    expect(screen.getByText(/شماره تماس و نشانی شما تنها پس از تایید در دسترس/)).toBeInTheDocument();
    expect(screen.getByText('تایید نهایی و پذیرش درخواست')).toBeInTheDocument();

    fireEvent.click(screen.getByText('تایید نهایی و پذیرش درخواست'));
    expect(handleConfirm).toHaveBeenCalledWith(
      sampleRequest.id,
      expect.any(String),
      expect.any(String),
      expect.any(String)
    );
  });

  it('Scenario 3: Host offers hosting proactively to traveler heading to their city', () => {
    window.localStorage.setItem('hamja_current_user_clean_v1', JSON.stringify(hostUser));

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

    expect(screen.getByText(`پیشنهاد میزبانی به ${travelerUser.full_name} (دعوت به خانه شما)`)).toBeInTheDocument();
    expect(screen.getByText('ارسال پیشنهاد و دعوت به میزبانی')).toBeInTheDocument();
  });

  it('Scenario 4: Declining a request with preset reason and note', () => {
    const handleConfirm = vi.fn().mockResolvedValue(undefined);

    render(
      <DeclineRequestModal
        isOpen={true}
        onClose={vi.fn()}
        request={sampleRequest}
        onConfirm={handleConfirm}
      />
    );

    expect(screen.getByText(/عدم امکان میزبانی/)).toBeInTheDocument();
    expect(screen.getByText('تایید رد درخواست')).toBeInTheDocument();

    fireEvent.click(screen.getByText('تایید رد درخواست'));
    expect(handleConfirm).toHaveBeenCalledWith(
      sampleRequest.id,
      expect.any(String),
      expect.any(String)
    );
  });

  it('Scenario 5: Completing stay with mutual rating, review comments and tags', () => {
    const handleConfirm = vi.fn().mockResolvedValue(undefined);

    render(
      <ReviewExperienceModal
        isOpen={true}
        onClose={vi.fn()}
        request={sampleRequest}
        reviewerRole="guest"
        onConfirm={handleConfirm}
      />
    );

    expect(screen.getByText(new RegExp(`مهمان شدم · ثبت تجربه اقامت با ${sampleRequest.receiver_name}`))).toBeInTheDocument();
    expect(screen.getByText('ثبت تجربه و پایان موفقیت‌آمیز سفر')).toBeInTheDocument();

    // Type a review note so the form passes validation
    const textarea = screen.getByPlaceholderText(/مهمان خانه/);
    fireEvent.change(textarea, { target: { value: 'تجربه‌ای بسیار گرم و به‌یادماندنی در شیراز بود.' } });

    fireEvent.click(screen.getByText('ثبت تجربه و پایان موفقیت‌آمیز سفر'));
    expect(handleConfirm).toHaveBeenCalledWith(
      sampleRequest.id,
      expect.any(Number),
      expect.any(String),
      expect.any(Array)
    );
  });

  it('Scenario 6: Unverified user is blocked from sending requests and prompted to verify', () => {
    const unverifiedUser = {
      ...travelerUser,
      id: 'unverified-user',
      verification_status: 'unverified' as const,
      is_identity_verified: false,
    };
    window.localStorage.setItem('hamja_current_user_clean_v1', JSON.stringify(unverifiedUser));

    render(
      <AuthProvider>
        <HostingRequestModal
          isOpen={true}
          onClose={vi.fn()}
          host={hostUser}
        />
      </AuthProvider>
    );

    expect(screen.getByText('نیاز به تأیید احراز هویت')).toBeInTheDocument();
    expect(screen.getByText(/جهت حفظ امنیت جامعه هم‌بام و اعتماد متقابل اعضا/)).toBeInTheDocument();
    expect(screen.queryByText('ارسال درخواست میزبانی')).not.toBeInTheDocument();
  });

  it('Scenario 7: Role interaction capabilities enforce the 3x3 matrix accurately', () => {
    const maryamBoth: UserProfile = {
      ...hostUser,
      id: 'user-maryam-both',
      full_name: 'مریم رضایی',
      username: 'maryam_both',
      role: 'both',
      can_host: true,
    };
    const saraBoth: UserProfile = {
      ...hostUser,
      id: 'user-sara-both',
      full_name: 'سارا محمدی',
      username: 'sara_both',
      city: 'اصفهان',
      role: 'both',
      can_host: true,
    };
    const secondHost: UserProfile = { ...hostUser, id: 'host-2', username: 'host_2' };
    const secondTraveler: UserProfile = { ...travelerUser, id: 'traveler-2', username: 'traveler_2' };

    // both <-> both: can BOTH request stay and offer hosting
    const bothToBoth = getInteractionCapabilities(maryamBoth, saraBoth);
    expect(bothToBoth.canRequestStay).toBe(true);
    expect(bothToBoth.canOfferHosting).toBe(true);
    expect(bothToBoth.isMutualPair).toBe(true);
    expect(bothToBoth.incompatibleReason).toBeUndefined();

    // host <-> host: neither allowed
    const hostToHost = getInteractionCapabilities(hostUser, secondHost);
    expect(hostToHost.canRequestStay).toBe(false);
    expect(hostToHost.canOfferHosting).toBe(false);
    expect(hostToHost.incompatibleReason).toContain('فقط میزبان');

    // traveler <-> traveler: neither allowed
    const travelerToTraveler = getInteractionCapabilities(travelerUser, secondTraveler);
    expect(travelerToTraveler.canRequestStay).toBe(false);
    expect(travelerToTraveler.canOfferHosting).toBe(false);
    expect(travelerToTraveler.incompatibleReason).toContain('فقط مهمان');

    // host -> both & both -> traveler: only offer_hosting
    expect(getInteractionCapabilities(hostUser, saraBoth)).toMatchObject({
      canRequestStay: false,
      canOfferHosting: true,
    });
    expect(getInteractionCapabilities(maryamBoth, travelerUser)).toMatchObject({
      canRequestStay: false,
      canOfferHosting: true,
    });

    // traveler -> both & both -> host: only request_stay
    expect(getInteractionCapabilities(travelerUser, saraBoth)).toMatchObject({
      canRequestStay: true,
      canOfferHosting: false,
    });
    expect(getInteractionCapabilities(maryamBoth, hostUser)).toMatchObject({
      canRequestStay: true,
      canOfferHosting: false,
    });

    // self check
    expect(getInteractionCapabilities(maryamBoth, maryamBoth)).toMatchObject({
      isSelf: true,
      canRequestStay: false,
      canOfferHosting: false,
    });
  });

  it('Scenario 8: offer_hosting form captures host capacity, sleeping arrangement, confidential contact, and excludes guest wording', () => {
    const maryamBoth: UserProfile = {
      ...hostUser,
      id: 'user-maryam-offer',
      full_name: 'مریم رضایی',
      username: 'maryam_offer',
      role: 'both',
      can_host: true,
      phone: '09120001122',
    };
    window.localStorage.setItem('hamja_current_user_clean_v1', JSON.stringify(maryamBoth));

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

    // Must show host capacity & sleeping options & Method 1 confidential inputs
    expect(screen.getByText('ظرفیت قابل پذیرش در خانه شما (نفر)')).toBeInTheDocument();
    expect(screen.getByText('امکان پذیرش ۱ نفر')).toBeInTheDocument();
    expect(screen.getByText('امکان پذیرش ۲ نفر')).toBeInTheDocument();
    expect(screen.getByText('امکان پذیرش ۳ نفر یا بیشتر')).toBeInTheDocument();
    expect(screen.getByText('شرایط فضای استراحت در خانه شما')).toBeInTheDocument();
    expect(screen.getByText('شماره تماس مستقیم شما (میزبان)')).toBeInTheDocument();
    expect(screen.getByText(/نشانی دقیق خانه شما در شهر/)).toBeInTheDocument();

    // Must NOT show traveler-only wording or leak free-text target_travel_dates into date input
    expect(screen.queryByText(/تنها سفر می‌کنم/)).not.toBeInTheDocument();
    const startInput = screen.getByPlaceholderText('انتخاب تاریخ شروع') as HTMLInputElement;
    const endInput = screen.getByPlaceholderText('انتخاب تاریخ پایان') as HTMLInputElement;
    expect(startInput.value).toBe('');
    expect(endInput.value).toBe('');
    expect(startInput.readOnly).toBe(true);
    expect(endInput.readOnly).toBe(true);
  });

  it('Scenario 9: Method 1 host_invitation acceptance collects only guest phone and note (no home address)', () => {
    const hostInvitationReq: HostingRequest = {
      id: 'inv-method1-1',
      sender_id: hostUser.id,
      sender_name: hostUser.full_name,
      sender_city: hostUser.city,
      receiver_id: travelerUser.id,
      receiver_name: travelerUser.full_name,
      receiver_city: travelerUser.city,
      start_date: '1405/07/10',
      end_date: '1405/07/13',
      guest_count: 1,
      message: 'خوشحال می‌شم در شیراز میزبان شما باشم.',
      status: 'pending',
      request_type: 'host_invitation',
      exact_address_unlocked: JSON.stringify({
        address: 'شیراز، خیابان ارم، پلاک ۱۲',
        phone: '09171112233',
        sleeping_arrangement: 'private_with_bed',
        hosting_city: 'شیراز',
      }),
      created_at: new Date().toISOString(),
    };

    const handleConfirm = vi.fn().mockResolvedValue(undefined);
    render(
      <AcceptRequestModal
        isOpen={true}
        onClose={vi.fn()}
        request={hostInvitationReq}
        currentUser={{ ...travelerUser, phone: '09129998877' }}
        onConfirm={handleConfirm}
      />
    );

    expect(screen.getByText(`پذیرش دعوت میزبانی از ${hostUser.full_name}`)).toBeInTheDocument();
    expect(screen.getByText('شماره تماس مستقیم شما جهت هماهنگی با میزبان')).toBeInTheDocument();
    expect(screen.queryByText(/نشانی دقیق خانه یا محل قرار/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('تایید نهایی و پذیرش دعوت میزبانی'));
    expect(handleConfirm).toHaveBeenCalledWith(
      hostInvitationReq.id,
      '',
      '09129998877',
      expect.any(String)
    );
  });

  it('Scenario 10: Declining a host_invitation uses guest-perspective reasons', () => {
    const hostInvitationReq: HostingRequest = {
      ...sampleRequest,
      id: 'inv-decline-1',
      sender_id: hostUser.id,
      sender_name: hostUser.full_name,
      receiver_id: travelerUser.id,
      receiver_name: travelerUser.full_name,
      request_type: 'host_invitation',
    };

    const handleConfirm = vi.fn().mockResolvedValue(undefined);
    render(
      <DeclineRequestModal
        isOpen={true}
        onClose={vi.fn()}
        request={hostInvitationReq}
        onConfirm={handleConfirm}
      />
    );

    expect(screen.getByText(`رد محترمانه دعوت میزبانی از ${hostUser.full_name}`)).toBeInTheDocument();
    expect(screen.getByText('برنامه سفرم تغییر کرده یا در این تاریخ سفر نمی‌کنم')).toBeInTheDocument();
    fireEvent.click(screen.getByText('تایید رد دعوت'));
    expect(handleConfirm).toHaveBeenCalledWith(
      hostInvitationReq.id,
      'برنامه سفرم تغییر کرده یا در این تاریخ سفر نمی‌کنم',
      expect.any(String)
    );
  });

  it('Scenario 11: ReviewExperienceModal and LatestHostingsStories resolve host/guest accurately on host_invitation', () => {
    const completedInvitation: HostingRequest = {
      id: 'inv-completed-1',
      sender_id: hostUser.id,
      sender_name: hostUser.full_name,
      sender_city: hostUser.city,
      receiver_id: travelerUser.id,
      receiver_name: travelerUser.full_name,
      receiver_city: travelerUser.city,
      start_date: '1405/08/10',
      end_date: '1405/08/14',
      guest_count: 1,
      message: 'دعوت میزبانی در شیراز',
      status: 'completed',
      request_type: 'host_invitation',
      exact_address_unlocked: JSON.stringify({
        address: 'شیراز، حافظیه',
        phone: '09171112233',
        guest_phone: '09129998877',
        hosting_city: 'شیراز',
      }),
      host_response_note: JSON.stringify({
        type: 'completed_reviews',
        guest_review: {
          rating: 5,
          comment: 'میزبانی فوق‌العاده در شیراز!',
          reviewer_id: travelerUser.id,
          reviewer_name: travelerUser.full_name,
          reviewer_city: travelerUser.city,
        },
      }),
      created_at: new Date().toISOString(),
    };

    // Guest reviewing Host -> target must be sender (hostUser.full_name), NOT receiver (travelerUser)
    render(
      <ReviewExperienceModal
        isOpen={true}
        onClose={vi.fn()}
        request={completedInvitation}
        reviewerRole="guest"
        onConfirm={vi.fn()}
      />
    );
    expect(
      screen.getByText(new RegExp(`مهمان شدم · ثبت تجربه اقامت با ${hostUser.full_name}`))
    ).toBeInTheDocument();

    // Story parser must place sender as host and receiver as guest
    const story = parseStoryFromRequest(completedInvitation);
    expect(story).not.toBeNull();
    expect(story?.host.name).toBe(hostUser.full_name);
    expect(story?.guest.name).toBe(travelerUser.full_name);
    expect(story?.title).toContain(`${travelerUser.full_name} از ${travelerUser.city} مهمان ${hostUser.full_name} در ${hostUser.city} شد`);
  });

  it('Scenario 12: HostingRequestModal opens read-only PersianDatePicker and prevents free-text typing', () => {
    window.localStorage.setItem('hamja_current_user_clean_v1', JSON.stringify(travelerUser));

    render(
      <AuthProvider>
        <HostingRequestModal
          isOpen={true}
          onClose={vi.fn()}
          host={hostUser}
          mode="request_stay"
        />
      </AuthProvider>
    );

    const startInput = screen.getByPlaceholderText('انتخاب تاریخ شروع') as HTMLInputElement;
    const endInput = screen.getByPlaceholderText('انتخاب تاریخ پایان') as HTMLInputElement;
    expect(startInput.readOnly).toBe(true);
    expect(endInput.readOnly).toBe(true);

    // Click start date input to open calendar dialog and choose "امروز"
    fireEvent.click(startInput);
    const dialog = screen.getByRole('dialog', { name: 'انتخابگر تاریخ شمسی' });
    expect(dialog).toBeInTheDocument();

    const todayButton = screen.getByRole('button', { name: /امروز/ });
    fireEvent.click(todayButton);

    expect(startInput.value).toMatch(/^[۰-۹]{4}\/[۰-۹]{2}\/[۰-۹]{2}$/);
  });
});
