import React, { useState, useEffect, useCallback, useLayoutEffect, useRef } from 'react';
import type {
  TabId,
  CalendarSubView,
  AuthSession,
  PersonProfile,
  ProfileRequirementLevel,
} from './core/types';
import { hasFullNatalProfile, isAdminRole, meetsProfileRequirement } from './core/auth';
import {
  applyMobileTabState,
  getMobileTabRequirement,
  resolveMobileTab,
  type MobileTabId,
} from './core/navigation/mobile_nav';
import { isPermissionGranted, requestPermission, sendNotification } from '@tauri-apps/plugin-notification';
import {
  accountScopedKey,
  initDatabase,
  isTauriRuntime,
  getUpcomingAnniversaries,
  getCurrentAuthSession,
  getCurrentPersonalProfile,
  logoutAuthSession,
  syncUserDataFromSupabase,
} from './data/db';
import {
  getActiveProfile,
  subscribeProfileStore,
} from './data/profile_store';
import { checkForAppUpdate, type UpdateCheckResult } from './core/updater';
import { hasNativeApkUpdater } from './core/android_updater';
import UpdateDialog from './components/UpdateDialog';
import TopWorkspaceBar from './components/TopWorkspaceBar';
import LoginScreen from './components/LoginScreen';
import AccountSettingsContent from './components/account/AccountSettingsContent';
import BirthProfileRequiredModal from './components/BirthProfileRequiredModal';
import MobileBottomNav from './components/mobile/MobileBottomNav';
import CalendarHubView from './views/CalendarHubView';
import DestinyHubView from './views/DestinyHubView';
import ThemeProvider from './components/theme/ThemeProvider';
import WorkspaceBackdrop from './components/theme/WorkspaceBackdrop';
import { useKeyboardViewport } from './components/shared/useKeyboardViewport';
import { formatDMY, formatIsoDate } from './core/date_utils';
import { emitLacFlock } from './components/theme/lacFlockBus';

async function notifyUpcomingEventsOnce(accountId?: string): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    let granted = await isPermissionGranted();
    if (!granted) granted = (await requestPermission()) === 'granted';
    if (!granted) return;
    for (const { date, event } of await getUpcomingAnniversaries(7, accountId)) {
      const key = accountScopedKey(`notif:${date}:${event.id}`);
      if (localStorage.getItem(key)) continue;
      const [y, m, d] = date.split('-');
      sendNotification({ title: 'Sự kiện sắp tới', body: `${d}/${m}/${y}: ${event.title}` });
      localStorage.setItem(key, '1');
    }
  } catch (err) {
    console.error('Event notification failed:', err);
  }
}

/** Màn mở đầu là Hôm Nay */
const HOME_SUB_VIEW: CalendarSubView = 'daily';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabId>('calendar');
  const [calendarSubView, setCalendarSubView] = useState<CalendarSubView>(HOME_SUB_VIEW);
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  // Đồng bộ hồ sơ cá nhân 1–1 từ ProfileStore
  const [activeProfile, setActiveProfile] = useState<PersonProfile | null>(() =>
    getActiveProfile()
  );

  const [dbReady, setDbReady] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);
  const [authSession, setAuthSession] = useState<AuthSession | null>(null);
  const [mobileAccountOpen, setMobileAccountOpen] = useState(false);
  // Bàn phím ảo: ẩn thanh tab khi mở, trả vị trí cuộn của trang về 0 khi đóng
  useKeyboardViewport();
  const [loginRegisterPrompt, setLoginRegisterPrompt] = useState(false);
  const [profileGate, setProfileGate] = useState<{
    featureName: string;
    level: ProfileRequirementLevel;
    onReady?: () => void;
  } | null>(null);

  // Tăng sau mỗi lần đồng bộ từ máy chủ để màn đang mở nạp lại dữ liệu
  const [dataVersion, setDataVersion] = useState(0);
  const [updateAvailable, setUpdateAvailable] = useState<UpdateCheckResult | null>(null);

  useEffect(() => {
    return subscribeProfileStore(() => {
      setActiveProfile(getActiveProfile());
    });
  }, []);

  // Cổng kiểm tra hồ sơ 2 mức: 'birth_date' (Trạch Nhật) và 'full_chart' (Tinh Bàn / Nhật Vận / Đại Sư AI)
  const ensureProfile = useCallback(
    (featureName: string, level: ProfileRequirementLevel, onReady: () => void) => {
      const current = getActiveProfile() ?? activeProfile;
      if (meetsProfileRequirement(current, level)) {
        onReady();
        return;
      }
      setProfileGate({ featureName, level, onReady });
    },
    [activeProfile]
  );

  // Hồ sơ không còn đủ giờ sinh: rời Tinh Bàn
  useEffect(() => {
    if (activeTab === 'chart' && !hasFullNatalProfile(activeProfile)) setActiveTab('calendar');
  }, [activeTab, activeProfile]);

  // Điện thoại giữ app qua đêm: mở lại vào ngày mới thì màn đang xem hôm qua chuyển sang hôm nay
  useEffect(() => {
    let today = formatIsoDate(new Date());
    const onVisible = () => {
      const now = formatIsoDate(new Date());
      if (document.visibilityState !== 'visible' || now === today) return;
      const previous = today;
      today = now;
      setSelectedDate((d) => (formatIsoDate(d) === previous ? new Date() : d));
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  const mobileTab = resolveMobileTab({
    activeTab,
    calendarSubView,
    mobileAccountOpen,
  });

  // Các màn dùng chung một vùng cuộn: đổi màn thì về đầu trang, không giữ độ cuộn của màn trước
  const mainRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (mainRef.current) mainRef.current.scrollTop = 0;
  }, [mobileTab]);

  const commitMobileTab = useCallback(
    (target: MobileTabId) => {
      // Bấm tab Hôm Nay → luôn về ngày hôm nay
      // (nút "Xem ngày này" ở Lịch đi đường khác nên vẫn giữ ngày đã chọn)
      if (target === 'daily') setSelectedDate(new Date());
      const next = applyMobileTabState(
        { activeTab, calendarSubView, mobileAccountOpen },
        target
      );
      setActiveTab(next.activeTab);
      setCalendarSubView(next.calendarSubView);
      setMobileAccountOpen(next.mobileAccountOpen);
    },
    [activeTab, calendarSubView, mobileAccountOpen]
  );

  const handleMobileTabChange = useCallback(
    (target: MobileTabId) => {
      const req = getMobileTabRequirement(target);
      if (req) {
        ensureProfile(req.featureName, req.level, () => commitMobileTab(target));
        return;
      }
      commitMobileTab(target);
    },
    [commitMobileTab, ensureProfile]
  );

  const refreshCloudData = useCallback(async (accountId: string) => {
    try {
      await syncUserDataFromSupabase(accountId);
      setDataVersion((v) => v + 1);
    } catch {
      // Giữ dữ liệu cache cục bộ khi mất mạng
    }
  }, []);

  // Kiểm tra bản mới mỗi lần mở app (không phụ thuộc đăng nhập).
  // Chỉ hỏi khi có cầu nối LncUpdater (tải và cài APK trong app); chạy trong trình duyệt thì không hỏi.
  const nativeApkUpdater = hasNativeApkUpdater();
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void checkForAppUpdate().then((res) => {
        if (res && res.hasUpdate) setUpdateAvailable(res);
      });
    }, 2500);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    initDatabase()
      .then(async () => {
        const session = await getCurrentAuthSession();
        if (session) {
          setAuthSession(session);
          const profile = getActiveProfile() || (await getCurrentPersonalProfile());
          setActiveProfile(profile);
          void notifyUpcomingEventsOnce(session.accountId);
          void refreshCloudData(session.accountId);
        }
        setDbReady(true);
      })
      .catch(async (err: unknown) => {
        console.error('Database init failed:', err);
        setDbError(err instanceof Error ? err.message : String(err));
        const session = await getCurrentAuthSession().catch(() => null);
        if (session) {
          setAuthSession(session);
          setActiveProfile(getActiveProfile());
          void refreshCloudData(session.accountId);
        }
        setDbReady(true);
      });
  }, [refreshCloudData]);

  const handleAuthenticated = async (session: AuthSession) => {
    setLoginRegisterPrompt(false);
    setProfileGate(null);
    setMobileAccountOpen(false);
    setActiveTab('calendar');
    setCalendarSubView(HOME_SUB_VIEW);
    setSelectedDate(new Date());
    setAuthSession(session);
    // Đăng nhập thành công → đàn chim Lạc bay ngang một lượt làm hiệu ứng chuyển cảnh
    emitLacFlock('right');
    const profile = getActiveProfile() || (await getCurrentPersonalProfile());
    setActiveProfile(profile);
    void notifyUpcomingEventsOnce(session.accountId);
    void refreshCloudData(session.accountId);
  };

  const handleLogout = async () => {
    await logoutAuthSession();
    setMobileAccountOpen(false);
    setProfileGate(null);
    setLoginRegisterPrompt(false);
    setActiveTab('calendar');
    setCalendarSubView(HOME_SUB_VIEW);
    setActiveProfile(null);
    setAuthSession(null);
  };

  const handleStartRegisterNewAccount = async () => {
    await logoutAuthSession();
    setMobileAccountOpen(false);
    setProfileGate(null);
    setLoginRegisterPrompt(true);
    setActiveTab('calendar');
    setCalendarSubView(HOME_SUB_VIEW);
    setActiveProfile(null);
    setAuthSession(null);
  };

  const renderActiveView = () => {
    const viewKey = authSession?.accountId || 'anon';
    switch (activeTab) {
      case 'calendar':
        return (
          <CalendarHubView
            key={viewKey}
            subView={calendarSubView}
            onSubViewChange={setCalendarSubView}
            selectedDate={selectedDate}
            onDateChange={setSelectedDate}
            profile={activeProfile}
            dataVersion={dataVersion}
            onRequireProfile={ensureProfile}
          />
        );
      case 'chart':
        return activeProfile && hasFullNatalProfile(activeProfile) ? (
          <DestinyHubView
            key={viewKey}
            selectedDate={selectedDate}
            profile={activeProfile}
            onRequireProfile={ensureProfile}
          />
        ) : null;
      default:
        return null;
    }
  };

  if (!dbReady) {
    return (
      <div className="h-screen supports-[height:100dvh]:h-[100dvh] flex items-center justify-center bg-paper">
        <div className="text-center">
          <div className="animate-spin w-8 h-8 border-2 border-accent border-t-transparent rounded-full mx-auto mb-4" />
          <p className="text-ink-soft text-sm">Đang khởi tạo...</p>
        </div>
      </div>
    );
  }

  if (!authSession) {
    return (
      <ThemeProvider>
        {/* Cùng vị trí + key với lớp nền trong khung app → không bị gắn lại khi đăng nhập */}
        <WorkspaceBackdrop
          key="app-backdrop"
          activeTab={activeTab}
          isLoginView
        />
        <LoginScreen
          onAuthenticated={(s) => void handleAuthenticated(s)}
          initialRegisterPrompt={loginRegisterPrompt}
        />
      </ThemeProvider>
    );
  }

  const isAdmin = isAdminRole(authSession.role);

  return (
    <ThemeProvider>
    {/* Lớp nền duy nhất của cả app (fixed, z-0): luôn gắn nên chuyển động không ngắt khi đổi tab */}
    <WorkspaceBackdrop
      key="app-backdrop"
      activeTab={activeTab}
      isAccountView={mobileAccountOpen}
    />
    <div className="relative z-10 h-screen supports-[height:100dvh]:h-[100dvh] w-full flex justify-center overflow-hidden">
      <div className="flex-1 min-w-0 max-w-[640px] h-full flex flex-col overflow-hidden">
        <TopWorkspaceBar
          isAdmin={isAdmin}
          mobileTab={mobileTab}
          otherDay={
            mobileTab === 'daily' && formatIsoDate(selectedDate) !== formatIsoDate(new Date())
              ? { label: formatDMY(selectedDate), onBackToToday: () => setSelectedDate(new Date()) }
              : null
          }
        />

        {/* Vùng làm việc: wrapper không cuộn, chỉ <main> cuộn (lớp nền nằm ở gốc app) */}
        <div className="relative flex-1 min-h-0 overflow-hidden">

        <main ref={mainRef} className="relative z-10 h-full min-w-0 overflow-y-auto overflow-x-hidden pb-5">
          {/* Hộp thoại Cập nhật / Để sau ("Để sau" → hỏi lại lần mở app tới) */}
          {updateAvailable && updateAvailable.hasUpdate && nativeApkUpdater && (
            <UpdateDialog update={updateAvailable} onLater={() => setUpdateAvailable(null)} />
          )}
          {dbError && (
            <div className="mx-3 mt-3 px-3.5 py-2 bg-red-600/10 border border-red-600/30 rounded-lg text-red-700 text-sm">
              ⚠ Lỗi cơ sở dữ liệu: {dbError}
            </div>
          )}
          {mobileAccountOpen ? (
            <div>
              <AccountSettingsContent
                session={authSession}
                profile={activeProfile}
                onProfileUpdated={(updatedProfile, updatedSession) => {
                  setActiveProfile(updatedProfile);
                  setAuthSession(updatedSession);
                }}
                onLogout={() => void handleLogout()}
                onStartRegisterNewAccount={() => void handleStartRegisterNewAccount()}
              />
            </div>
          ) : (
            renderActiveView()
          )}
        </main>
        </div>

        <MobileBottomNav activeTab={mobileTab} onTabChange={handleMobileTabChange} />
      </div>

      {/* Popup nhập/bổ sung Hồ sơ cá nhân trước khi mở các tính năng Tử Vi / Trạch Nhật */}
      <BirthProfileRequiredModal
        isOpen={Boolean(profileGate)}
        featureName={profileGate?.featureName || 'Tử Vi'}
        requirementLevel={profileGate?.level || 'full_chart'}
        profile={activeProfile}
        onClose={() => setProfileGate(null)}
        onSaved={(updatedProfile, updatedSession) => {
          setActiveProfile(updatedProfile);
          setAuthSession(updatedSession);
          const callback = profileGate?.onReady;
          setProfileGate(null);
          callback?.();
        }}
      />
    </div>
    </ThemeProvider>
  );
};

export default App;
