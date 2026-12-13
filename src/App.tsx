import React, { useState, useEffect, useCallback } from 'react';
import { Sparkles, X } from 'lucide-react';
import type {
  TabId,
  CalendarSubView,
  ChartSubView,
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
import { getUpcomingHolidays, type UpcomingHoliday } from './core/calendar_engine';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { isPermissionGranted, requestPermission, sendNotification } from '@tauri-apps/plugin-notification';
import {
  accountScopedKey,
  initDatabase,
  isTauriRuntime,
  getUpcomingAnniversaries,
  getUpcomingSpecialEvents,
  getCurrentAuthSession,
  getCurrentPersonalProfile,
  logoutAuthSession,
  syncUserDataFromSupabase,
  type UpcomingSpecialEvent,
} from './data/db';
import {
  getActiveProfile,
  subscribeProfileStore,
} from './data/profile_store';
import { checkForAppUpdate, openUpdateDownload, type UpdateCheckResult } from './core/updater';
import Sidebar from './components/Sidebar';
import TopWorkspaceBar from './components/TopWorkspaceBar';
import ReminderPopup from './components/ReminderPopup';
import LoginScreen from './components/LoginScreen';
import AccountSwitchModal from './components/AccountSwitchModal';
import AccountSettingsContent from './components/account/AccountSettingsContent';
import BirthProfileRequiredModal from './components/BirthProfileRequiredModal';
import MobileBottomNav from './components/mobile/MobileBottomNav';
import CalendarHubView from './views/CalendarHubView';
import DestinyHubView from './views/DestinyHubView';
import { useKeyboardShortcut, isTypingTarget } from './components/shared/useKeyboardShortcut';
import ThemeProvider, { type ViewMonth } from './components/theme/ThemeProvider';
import WorkspaceBackdrop from './components/theme/WorkspaceBackdrop';
import {
  CHART_BACKDROP_LABEL,
  useChartBackdrop,
} from './components/theme/chartBackdrop';

/** Phím tắt Alt+số → phân hệ tương ứng. */
const TAB_SHORTCUTS: Record<string, TabId> = {
  '1': 'calendar',
  '2': 'chart',
};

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

const App: React.FC = () => {
  // Mặc định mở Lịch Tử Vi AI (Tổng quan tháng)
  const [activeTab, setActiveTab] = useState<TabId>('calendar');
  const [calendarSubView, setCalendarSubView] = useState<CalendarSubView>('month');
  const [chartSubView, setChartSubView] = useState<ChartSubView>('natal');
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  // Tháng Dương lịch đang xem (quyết định ảnh nền & palette): theo selectedDate, và theo lưới
  // Lịch Tháng khi bấm ‹ › (Tab3 báo qua onVisibleMonthChange). Sang Tinh Bàn giữ giá trị cuối.
  const [viewMonth, setViewMonth] = useState<ViewMonth>(() => ({
    year: selectedDate.getFullYear(),
    month0: selectedDate.getMonth(),
  }));

  const updateViewMonth = useCallback((year: number, month0: number) => {
    setViewMonth((prev) => (prev.year === year && prev.month0 === month0 ? prev : { year, month0 }));
  }, []);

  useEffect(() => {
    updateViewMonth(selectedDate.getFullYear(), selectedDate.getMonth());
  }, [selectedDate, updateViewMonth]);

  // Đồng bộ hồ sơ cá nhân 1–1 từ ProfileStore
  const [activeProfile, setActiveProfile] = useState<PersonProfile | null>(() =>
    getActiveProfile()
  );

  const [dbReady, setDbReady] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);
  const [authSession, setAuthSession] = useState<AuthSession | null>(null);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [mobileAccountOpen, setMobileAccountOpen] = useState(false);
  // DEMO nền Tinh Bàn: nút ✦ chuyển vòng Ảnh tháng → Galaxy → Trống đồng (lưu localStorage)
  const [chartBackdrop, cycleChartBackdrop] = useChartBackdrop();
  // Nút ✦ đổi nền chỉ có ở Tinh Bàn và Lịch tháng (không ở Hồ Sơ mobile)
  const showBackdropToggle =
    (activeTab === 'chart' || (activeTab === 'calendar' && calendarSubView === 'month')) && !mobileAccountOpen;
  const [loginRegisterPrompt, setLoginRegisterPrompt] = useState(false);
  const [profileGate, setProfileGate] = useState<{
    featureName: string;
    level: ProfileRequirementLevel;
    onReady?: () => void;
  } | null>(null);

  // Trạng thái thu gọn Sidebar (lưu localStorage)
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('lnc4tl:sidebar_collapsed_v1') === '1';
    } catch {
      return false;
    }
  });

  // Pop-up Chào Ngày Mới mở ngay khi đăng nhập vào phần mềm
  const [reminderOpen, setReminderOpen] = useState(false);
  const [upcomingSpecialEvents, setUpcomingSpecialEvents] = useState<UpcomingSpecialEvent[]>([]);
  const [upcomingHolidays, setUpcomingHolidays] = useState<UpcomingHoliday[]>([]);
  const [updateAvailable, setUpdateAvailable] = useState<UpdateCheckResult | null>(null);

  useEffect(() => {
    return subscribeProfileStore(() => {
      setActiveProfile(getActiveProfile());
    });
  }, []);

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('lnc4tl:sidebar_collapsed_v1', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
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

  // Nếu đang ở tab Tinh Bàn hoặc Chi tiết Nhật Vận mà hồ sơ không còn đủ giờ sinh thì quay về Lịch Tháng
  useEffect(() => {
    if (!hasFullNatalProfile(activeProfile)) {
      if (activeTab === 'chart') setActiveTab('calendar');
      if (calendarSubView === 'daily') setCalendarSubView('month');
    }
  }, [activeTab, calendarSubView, activeProfile]);

  // Khi khung nhìn mở rộng lên Desktop (>= 768px), tự tắt chế độ trang Hồ sơ inline của Mobile
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mql = window.matchMedia('(min-width: 768px)');
    const handleViewport = () => {
      if (mql.matches) setMobileAccountOpen(false);
    };
    handleViewport();
    mql.addEventListener('change', handleViewport);
    return () => mql.removeEventListener('change', handleViewport);
  }, []);

  const handleTabChange = useCallback(
    (tab: TabId) => {
      setMobileAccountOpen(false);
      if (tab === 'chart') {
        if (activeTab === 'chart') {
          return;
        }
        ensureProfile('Tinh Bàn 12 Cung', 'full_chart', () => setActiveTab('chart'));
        return;
      }
      if (tab === activeTab) {
        if (tab === 'calendar' && calendarSubView !== 'month') setCalendarSubView('month');
        return;
      }
      setActiveTab(tab);
    },
    [activeTab, calendarSubView, ensureProfile]
  );

  const mobileTab = resolveMobileTab({
    activeTab,
    calendarSubView,
    mobileAccountOpen,
  });

  const commitMobileTab = useCallback(
    (target: MobileTabId) => {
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

  // Phím tắt PC: Ctrl+B (Thu gọn Sidebar), Alt+1..2 (Chuyển Phân hệ)
  useKeyboardShortcut(
    (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        toggleSidebar();
        return;
      }
      if (isTypingTarget(e.target)) return;
      if (e.altKey && !e.ctrlKey && !e.metaKey && TAB_SHORTCUTS[e.key]) {
        e.preventDefault();
        handleTabChange(TAB_SHORTCUTS[e.key]);
      }
    },
    { enabled: Boolean(authSession) }
  );

  const refreshCloudSpecialEvents = useCallback(async (accountId: string) => {
    try {
      await syncUserDataFromSupabase(accountId);
      const syncedSpecials = await getUpcomingSpecialEvents(7, new Date(), accountId);
      setUpcomingSpecialEvents(syncedSpecials);
    } catch {
      // Giữ dữ liệu cache cục bộ khi mất mạng
    }
  }, []);

  const loadStartupReminders = useCallback(async (accountId?: string) => {
    const holidays = getUpcomingHolidays(new Date(), 7);
    let specialEvents: UpcomingSpecialEvent[] = [];
    try {
      specialEvents = await getUpcomingSpecialEvents(7, new Date(), accountId);
    } catch (err) {
      console.error('Failed to load upcoming special events:', err);
    }
    setUpcomingHolidays(holidays);
    setUpcomingSpecialEvents(specialEvents);
    setReminderOpen(true);

    void checkForAppUpdate().then((res) => {
      if (res && res.hasUpdate) {
        setUpdateAvailable(res);
      }
    });
  }, []);

  useEffect(() => {
    if (isTauriRuntime() && typeof window !== 'undefined' && window.innerWidth >= 768) {
      getCurrentWindow().maximize().catch(() => {});
    }

    initDatabase()
      .then(async () => {
        const session = await getCurrentAuthSession();
        if (session) {
          setAuthSession(session);
          const profile = getActiveProfile() || (await getCurrentPersonalProfile());
          setActiveProfile(profile);
          void notifyUpcomingEventsOnce(session.accountId);
          await loadStartupReminders(session.accountId);
          void refreshCloudSpecialEvents(session.accountId);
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
          await loadStartupReminders(session.accountId);
          void refreshCloudSpecialEvents(session.accountId);
        }
        setDbReady(true);
      });
  }, [loadStartupReminders, refreshCloudSpecialEvents]);

  const handleAuthenticated = async (session: AuthSession) => {
    setLoginRegisterPrompt(false);
    setProfileGate(null);
    setMobileAccountOpen(false);
    setActiveTab('calendar');
    setCalendarSubView('month');
    setAuthSession(session);
    const profile = getActiveProfile() || (await getCurrentPersonalProfile());
    setActiveProfile(profile);
    void notifyUpcomingEventsOnce(session.accountId);
    await loadStartupReminders(session.accountId);
    void refreshCloudSpecialEvents(session.accountId);
  };

  const handleLogout = async () => {
    await logoutAuthSession();
    setAccountModalOpen(false);
    setMobileAccountOpen(false);
    setReminderOpen(false);
    setProfileGate(null);
    setLoginRegisterPrompt(false);
    setActiveTab('calendar');
    setCalendarSubView('month');
    setActiveProfile(null);
    setAuthSession(null);
  };

  const handleStartRegisterNewAccount = async () => {
    await logoutAuthSession();
    setAccountModalOpen(false);
    setMobileAccountOpen(false);
    setReminderOpen(false);
    setProfileGate(null);
    setLoginRegisterPrompt(true);
    setActiveTab('calendar');
    setCalendarSubView('month');
    setActiveProfile(null);
    setAuthSession(null);
  };

  const handleSelectReminderDate = (dateStr: string) => {
    const [y, m, d] = dateStr.split('-').map(Number);
    if (y && m && d) {
      setSelectedDate(new Date(y, m - 1, d));
      setMobileAccountOpen(false);
      setActiveTab('calendar');
      setCalendarSubView('month');
      setReminderOpen(false);
    }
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
            onVisibleMonthChange={updateViewMonth}
            profile={activeProfile}
            onRequireProfile={ensureProfile}
          />
        );
      case 'chart':
        return activeProfile && hasFullNatalProfile(activeProfile) ? (
          <DestinyHubView
            key={viewKey}
            subView={chartSubView}
            onSubViewChange={setChartSubView}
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
      <div className="h-screen supports-[height:100dvh]:h-[100dvh] flex items-center justify-center bg-obsidian-canvas">
        <div className="text-center">
          <div className="animate-spin w-8 h-8 border-2 border-amber-400 border-t-transparent rounded-full mx-auto mb-4" />
          <p className="text-slate-400 text-sm">Đang khởi tạo...</p>
        </div>
      </div>
    );
  }

  if (!authSession) {
    return (
      <ThemeProvider viewMonth={viewMonth}>
        <LoginScreen
          onAuthenticated={(s) => void handleAuthenticated(s)}
          initialRegisterPrompt={loginRegisterPrompt}
        />
      </ThemeProvider>
    );
  }

  const isAdmin = isAdminRole(authSession.role);

  return (
    <ThemeProvider viewMonth={viewMonth}>
    <div className="h-screen supports-[height:100dvh]:h-[100dvh] w-full flex overflow-hidden bg-obsidian-canvas">
      <Sidebar
        activeTab={activeTab}
        onTabChange={handleTabChange}
        authSession={authSession}
        profile={activeProfile}
        onOpenAccountModal={() => setAccountModalOpen(true)}
        collapsed={sidebarCollapsed}
        onToggleCollapse={toggleSidebar}
      />

      <div className="flex-1 min-w-0 h-full flex flex-col overflow-hidden">
        <TopWorkspaceBar
          activeTab={activeTab}
          calendarSubView={calendarSubView}
          onCalendarSubViewChange={setCalendarSubView}
          onOpenReminder={() => setReminderOpen(true)}
          reminderCount={upcomingSpecialEvents.length + upcomingHolidays.length}
          isAdmin={isAdmin}
          mobileTab={mobileTab}
          mobileExtraAction={
            showBackdropToggle ? (
              <button
                type="button"
                onClick={cycleChartBackdrop}
                aria-label={`Nền Lịch & Tinh Bàn: ${CHART_BACKDROP_LABEL[chartBackdrop]} — bấm để đổi (demo)`}
                title={`Nền: ${CHART_BACKDROP_LABEL[chartBackdrop]} — bấm để đổi`}
                className={`min-w-[40px] min-h-[40px] p-2 rounded-lg border inline-flex items-center justify-center transition-all focus-ring ${
                  chartBackdrop === 'month'
                    ? 'bg-obsidian-card border-slate-700/60 text-slate-300'
                    : 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                }`}
              >
                <Sparkles className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              </button>
            ) : undefined
          }
        />

        {/* Vùng làm việc: wrapper không cuộn giữ lớp nền (ảnh tháng + Hero linh vật), chỉ <main> cuộn */}
        <div className="relative flex-1 min-h-0 overflow-hidden">
          <WorkspaceBackdrop
            activeTab={activeTab}
            calendarSubView={calendarSubView}
            selectedDate={selectedDate}
            gender={activeProfile?.gender}
            isAccountView={mobileAccountOpen}
            chartBackdrop={chartBackdrop}
          />

          {/* DEMO: nút ✦ chuyển nền (Ảnh tháng → Galaxy → Trống đồng), ở Tinh Bàn và Lịch tháng */}
          {showBackdropToggle && (
            <button
              type="button"
              onClick={cycleChartBackdrop}
              aria-label={`Nền Lịch & Tinh Bàn: ${CHART_BACKDROP_LABEL[chartBackdrop]} — bấm để đổi (demo)`}
              title={`Nền: ${CHART_BACKDROP_LABEL[chartBackdrop]} — bấm để đổi`}
              className={`max-md:hidden absolute z-20 right-5 bottom-5 h-11 pl-3 pr-3.5 rounded-full border backdrop-blur-md shadow-lg inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition-all focus-ring ${
                chartBackdrop === 'month'
                  ? 'bg-slate-900/70 border-slate-700 text-slate-300 hover:text-amber-300'
                  : 'bg-amber-500/25 border-amber-400/60 text-amber-200'
              }`}
            >
              <Sparkles className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
              {/* Desktop: nút nổi góc dưới phải; Mobile dùng nút trên thanh trên (mobileExtraAction) */}
              <span>{CHART_BACKDROP_LABEL[chartBackdrop]}</span>
            </button>
          )}

        <main className="relative z-10 h-full min-w-0 overflow-y-auto overflow-x-hidden pb-5 md:pb-0">
          {/* Banner thông báo cập nhật phiên bản mới (Auto-Update) */}
          {updateAvailable && updateAvailable.hasUpdate && (
            <div className="mx-3 md:mx-5 mt-3 px-4 py-2.5 bg-obsidian-card border border-amber-500/50 rounded-xl text-xs flex flex-wrap items-center justify-between gap-3 shadow-lg animate-fade-in">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="p-1.5 rounded-lg bg-amber-500/20 text-amber-400 shrink-0">
                  <Sparkles className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="font-bold text-white tracking-wide truncate leading-normal py-[0.08em]">
                    Đã có bản cập nhật mới v{updateAvailable.latestVersion}!
                  </p>
                  <p className="text-[11px] text-amber-200/80 truncate leading-normal py-[0.08em]">
                    {updateAvailable.changelog || 'Bổ sung tính năng mới & tối ưu trải nghiệm'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openUpdateDownload(updateAvailable.downloadUrl)}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-md transition-all flex items-center gap-1.5 focus-ring"
                >
                  <span>Cập Nhật Ngay</span>
                </button>
                <button
                  type="button"
                  onClick={() => setUpdateAvailable(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white transition-colors focus-ring"
                  title="Đóng thông báo"
                  aria-label="Đóng thông báo cập nhật"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>
            </div>
          )}

          {dbError && (
            <div className="mx-3 md:mx-5 mt-3 px-3.5 py-2 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm">
              ⚠ Lỗi cơ sở dữ liệu: {dbError}
            </div>
          )}
          {mobileAccountOpen ? (
            <div className="md:hidden">
              <AccountSettingsContent
                mode="page"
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

      {/* Pop-up Chào Ngày Mới */}
      <ReminderPopup
        isOpen={reminderOpen}
        onClose={() => setReminderOpen(false)}
        specialEvents={upcomingSpecialEvents}
        holidays={upcomingHolidays}
        onSelectDate={handleSelectReminderDate}
        selfName={activeProfile?.name || authSession.displayName}
      />

      {/* Modal Hồ sơ cá nhân & Cài đặt AI Gateway */}
      <AccountSwitchModal
        isOpen={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
        session={authSession}
        profile={activeProfile}
        onProfileUpdated={(updatedProfile, updatedSession) => {
          setActiveProfile(updatedProfile);
          setAuthSession(updatedSession);
        }}
        onLogout={() => void handleLogout()}
        onStartRegisterNewAccount={() => void handleStartRegisterNewAccount()}
      />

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
