import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Sparkles, X } from 'lucide-react';
import type {
  TabId,
  CalendarSubView,
  ChartSubView,
  AccountSpaceMode,
  PersonId,
  AuthSession,
  FamilyMember,
} from './core/types';
import { ALL_PEOPLE, togglePerson } from './core/people';
import { resolveAccountSpaceMode, hasCompleteBirthProfile } from './core/auth';
import { getUpcomingHolidays, type UpcomingHoliday } from './core/calendar_engine';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { isPermissionGranted, requestPermission, sendNotification } from '@tauri-apps/plugin-notification';
import {
  initDatabase,
  isTauriRuntime,
  getUpcomingAnniversaries,
  getUpcomingSpecialEvents,
  getCurrentAuthSession,
  logoutAuthSession,
  autoSyncExpensesOnMorningCycle,
  type UpcomingSpecialEvent,
} from './data/db';
import {
  DEFAULT_PROFILES,
  getFamilyMembers,
  getSelectedMemberIds,
  toggleFamilyMemberSelection,
  deriveLegacyPeopleSelection,
  subscribeProfileStore,
} from './data/profile_store';
import { checkForAppUpdate, openUpdateDownload, type UpdateCheckResult } from './core/updater';
import Sidebar from './components/Sidebar';
import TopWorkspaceBar from './components/TopWorkspaceBar';
import CommandPalette from './components/CommandPalette';
import ReminderPopup from './components/ReminderPopup';
import LoginScreen from './components/LoginScreen';
import AccountSwitchModal from './components/AccountSwitchModal';
import BirthProfileRequiredModal from './components/BirthProfileRequiredModal';
import CalendarHubView from './views/CalendarHubView';
import DestinyHubView from './views/DestinyHubView';
import Tab5_Expense from './views/Tab5_Expense';
import Tab6_GoldPrice from './views/Tab6_GoldPrice';

async function notifyAnniversaries(): Promise<void> {
  if (!isTauriRuntime()) return;
  try {
    let granted = await isPermissionGranted();
    if (!granted) granted = (await requestPermission()) === 'granted';
    if (!granted) return;
    for (const { date, event } of await getUpcomingAnniversaries(7)) {
      const key = `lnc4tl:notif:${date}:${event.id}`;
      if (localStorage.getItem(key)) continue;
      const [y, m, d] = date.split('-');
      sendNotification({ title: 'Ngày kỷ niệm sắp tới', body: `${d}/${m}/${y}: ${event.title}` });
      localStorage.setItem(key, '1');
    }
  } catch (err) {
    console.error('Anniversary notification failed:', err);
  }
}

const App: React.FC = () => {
  // Mặc định mở Lịch Trạch Cát (Tổng quan tháng) -> bấm đúp ngày vào Trạch Nhật chi tiết
  const [activeTab, setActiveTab] = useState<TabId>('calendar');
  const [calendarSubView, setCalendarSubView] = useState<CalendarSubView>('month');
  const [chartSubView, setChartSubView] = useState<ChartSubView>('natal');
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  // Mặc định luôn mở lên ở trạng thái chọn cả T và L
  const [selectedPeople, setSelectedPeople] = useState<PersonId[]>(ALL_PEOPLE);
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>(() => getFamilyMembers());
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>(() => getSelectedMemberIds());
  const [profileRevision, setProfileRevision] = useState(0);

  const [dbReady, setDbReady] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);
  const [authSession, setAuthSession] = useState<AuthSession | null>(null);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [loginRegisterPrompt, setLoginRegisterPrompt] = useState(false);
  const [birthProfileGate, setBirthProfileGate] = useState<{
    featureName: string;
    targetMember: FamilyMember | null;
    onReady?: () => void;
  } | null>(null);
  // Trạng thái thu gọn Sidebar (lưu localStorage) & Command Palette (Ctrl+K)
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('lnc4tl:sidebar_collapsed_v1') === '1';
    } catch {
      return false;
    }
  });
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  // Pop-up Chào Ngày Mới (3/4 màn hình) mở ngay khi đăng nhập vào phần mềm
  const [reminderOpen, setReminderOpen] = useState(false);
  const [upcomingSpecialEvents, setUpcomingSpecialEvents] = useState<UpcomingSpecialEvent[]>([]);
  const [upcomingHolidays, setUpcomingHolidays] = useState<UpcomingHoliday[]>([]);
  const [updateAvailable, setUpdateAvailable] = useState<UpdateCheckResult | null>(null);

  useEffect(() => {
    return subscribeProfileStore(() => {
      setFamilyMembers([...getFamilyMembers()]);
      setSelectedMemberIds([...getSelectedMemberIds()]);
      setSelectedPeople(deriveLegacyPeopleSelection());
      setProfileRevision((r) => r + 1);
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

  const accountMode: AccountSpaceMode = useMemo(
    () => resolveAccountSpaceMode(familyMembers, DEFAULT_PROFILES.L.solarBirthDate),
    [familyMembers]
  );
  const isSoloAccount = accountMode === 'solo';

  const currentMember = useMemo(
    () =>
      familyMembers.find((m) => m.id === authSession?.memberId) ||
      familyMembers[0] ||
      null,
    [familyMembers, authSession?.memberId]
  );
  const hasBirthProfile = hasCompleteBirthProfile(currentMember);

  // Bảo đảm tài khoản cá nhân (solo) luôn giữ selectedPeople = ['T']
  useEffect(() => {
    if (isSoloAccount && (selectedPeople.length !== 1 || selectedPeople[0] !== 'T')) {
      setSelectedPeople(['T']);
    }
  }, [isSoloAccount, selectedPeople]);

  const ensureBirthProfile = useCallback(
    (featureName: string, onReady: () => void, customMember?: FamilyMember) => {
      const target = customMember || currentMember;
      if (hasCompleteBirthProfile(target)) {
        onReady();
        return;
      }
      setBirthProfileGate({ featureName, targetMember: target, onReady });
    },
    [currentMember]
  );

  const requestMemberBirthProfile = useCallback(
    (member: FamilyMember, featureName: string) => {
      setBirthProfileGate({ featureName, targetMember: member });
    },
    []
  );

  const handleTabChange = useCallback(
    (tab: TabId) => {
      if (tab === 'chart') {
        if (activeTab === 'chart') {
          if (chartSubView !== 'natal') setChartSubView('natal');
          return;
        }
        ensureBirthProfile('Tinh Bàn & Duyên Phận', () => setActiveTab('chart'));
        return;
      }
      if (tab === activeTab) {
        if (tab === 'calendar' && calendarSubView !== 'month') setCalendarSubView('month');
        return;
      }
      setActiveTab(tab);
    },
    [activeTab, calendarSubView, chartSubView, ensureBirthProfile]
  );

  const handleNavigateCalendar = useCallback(
    (sub: CalendarSubView) => {
      if (sub === 'daily') {
        ensureBirthProfile('Trạch Nhật chi tiết', () => {
          setActiveTab('calendar');
          setCalendarSubView('daily');
        });
        return;
      }
      setActiveTab('calendar');
      setCalendarSubView('month');
    },
    [ensureBirthProfile]
  );

  const handleNavigateChart = useCallback(
    (sub: ChartSubView) => {
      ensureBirthProfile(sub === 'synastry' ? 'Duyên Phận' : 'Tinh Bàn 12 Cung', () => {
        setActiveTab('chart');
        setChartSubView(sub);
      });
    },
    [ensureBirthProfile]
  );

  // Phím tắt PC: Ctrl+K (Command Palette), Ctrl+B (Thu gọn Sidebar), Alt+1..4 (Chuyển Phân hệ)
  useEffect(() => {
    if (!authSession) return;
    const TAB_SHORTCUTS: Record<string, TabId> = {
      '1': 'calendar',
      '2': 'chart',
      '3': 'expense',
      '4': 'gold',
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((open) => !open);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        toggleSidebar();
        return;
      }
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isTyping) return;
      if (e.altKey && !e.ctrlKey && !e.metaKey && TAB_SHORTCUTS[e.key]) {
        e.preventDefault();
        handleTabChange(TAB_SHORTCUTS[e.key]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [authSession, toggleSidebar, handleTabChange]);

  const handleTogglePerson = (person: PersonId) => {
    const next = togglePerson(selectedPeople, person);
    setSelectedPeople(next);
  };

  const handleToggleMember = (memberId: string) => {
    const res = toggleFamilyMemberSelection(memberId);
    setSelectedMemberIds([...res.memberIds]);
    setSelectedPeople([...res.peopleSelection]);
  };

  const loadStartupReminders = useCallback(async () => {
    const holidays = getUpcomingHolidays(new Date(), 7);
    let specialEvents: UpcomingSpecialEvent[] = [];
    try {
      specialEvents = await getUpcomingSpecialEvents(7, new Date());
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
    if (isTauriRuntime()) {
      getCurrentWindow().maximize().catch(() => {});
    }

    initDatabase()
      .then(async () => {
        const session = await getCurrentAuthSession();
        if (session) {
          setAuthSession(session);
          setFamilyMembers([...getFamilyMembers()]);
          setSelectedMemberIds([...getSelectedMemberIds()]);
          setSelectedPeople(deriveLegacyPeopleSelection());
          void notifyAnniversaries();
          // Chỉ chạy đồng bộ đám mây sau khi đã xác thực phiên đăng nhập
          void autoSyncExpensesOnMorningCycle().catch(() => {});
          await loadStartupReminders();
        }
        setDbReady(true);
      })
      .catch(async (err: unknown) => {
        console.error('Database init failed:', err);
        setDbError(err instanceof Error ? err.message : String(err));
        const session = await getCurrentAuthSession().catch(() => null);
        if (session) {
          setAuthSession(session);
          await loadStartupReminders();
        }
        setDbReady(true);
      });
  }, [loadStartupReminders]);

  const handleAuthenticated = async (session: AuthSession) => {
    setLoginRegisterPrompt(false);
    setBirthProfileGate(null);
    setAuthSession(session);
    setFamilyMembers([...getFamilyMembers()]);
    setSelectedMemberIds([...getSelectedMemberIds()]);
    setSelectedPeople(deriveLegacyPeopleSelection());
    void notifyAnniversaries();
    void autoSyncExpensesOnMorningCycle().catch(() => {});
    await loadStartupReminders();
  };

  const handleLogout = async () => {
    await logoutAuthSession();
    setAccountModalOpen(false);
    setReminderOpen(false);
    setBirthProfileGate(null);
    setLoginRegisterPrompt(false);
    setAuthSession(null);
  };

  const handleStartRegisterNewAccount = async () => {
    await logoutAuthSession();
    setAccountModalOpen(false);
    setReminderOpen(false);
    setBirthProfileGate(null);
    setLoginRegisterPrompt(true);
    setAuthSession(null);
  };

  const handleSelectReminderDate = (dateStr: string) => {
    const [y, m, d] = dateStr.split('-').map(Number);
    if (y && m && d) {
      setSelectedDate(new Date(y, m - 1, d));
      setActiveTab('calendar');
      setCalendarSubView('month');
      setReminderOpen(false);
    }
  };

  const renderActiveView = () => {
    const viewKey = `${authSession?.accountId || 'anon'}:${profileRevision}`;
    switch (activeTab) {
      case 'calendar':
        return (
          <CalendarHubView
            key={viewKey}
            subView={calendarSubView}
            onSubViewChange={setCalendarSubView}
            selectedDate={selectedDate}
            onDateChange={setSelectedDate}
            selectedPeople={selectedPeople}
            isSoloAccount={isSoloAccount}
            hasBirthProfile={hasBirthProfile}
            onRequireBirthProfile={ensureBirthProfile}
          />
        );
      case 'chart':
        if (!authSession) return null;
        return (
          <DestinyHubView
            key={viewKey}
            subView={chartSubView}
            onSubViewChange={setChartSubView}
            selectedPeople={selectedPeople}
            selectedDate={selectedDate}
            authSession={authSession}
            familyMembers={familyMembers}
            onMembersChanged={(updated) => setFamilyMembers([...updated])}
            onRequestMemberBirthProfile={requestMemberBirthProfile}
          />
        );
      case 'expense':
        return (
          <Tab5_Expense
            key={viewKey}
            selectedPeople={selectedPeople}
            selectedDate={selectedDate}
            onOpenGoldPrice={() => setActiveTab('gold')}
            isSoloAccount={isSoloAccount}
            hasBirthProfile={hasBirthProfile}
            onRequestBirthProfile={() => ensureBirthProfile('Tử Vi Tài Bạch', () => {})}
          />
        );
      case 'gold':
        // Chỉ mount khi tab đang mở → chuyển tab khác là polling giá vàng dừng hẳn
        return <Tab6_GoldPrice />;
      default:
        return null;
    }
  };

  if (!dbReady) {
    return (
      <div className="h-screen flex items-center justify-center bg-slate-950">
        <div className="text-center">
          <div className="animate-spin w-8 h-8 border-2 border-amber-400 border-t-transparent rounded-full mx-auto mb-4" />
          <p className="text-slate-400 text-sm">Đang khởi tạo...</p>
        </div>
      </div>
    );
  }

  if (!authSession) {
    return (
      <LoginScreen
        onAuthenticated={(s) => void handleAuthenticated(s)}
        initialRegisterPrompt={loginRegisterPrompt}
      />
    );
  }

  return (
    <div className="h-screen w-full flex overflow-hidden bg-[#090b10]">
      <Sidebar
        activeTab={activeTab}
        onTabChange={handleTabChange}
        authSession={authSession}
        accountMode={accountMode}
        familyMembers={familyMembers}
        onOpenAccountModal={() => setAccountModalOpen(true)}
        collapsed={sidebarCollapsed}
        onToggleCollapse={toggleSidebar}
      />

      <div className="flex-1 min-w-0 h-full flex flex-col overflow-hidden">
        <TopWorkspaceBar
          activeTab={activeTab}
          calendarSubView={calendarSubView}
          chartSubView={chartSubView}
          onCalendarSubViewChange={setCalendarSubView}
          onChartSubViewChange={setChartSubView}
          selectedDate={selectedDate}
          onDateChange={setSelectedDate}
          selectedPeople={selectedPeople}
          onTogglePerson={handleTogglePerson}
          familyMembers={familyMembers}
          accountMode={accountMode}
          selectedMemberIds={selectedMemberIds}
          onToggleMember={handleToggleMember}
          onOpenCommandPalette={() => setCommandPaletteOpen(true)}
          onOpenReminder={() => setReminderOpen(true)}
          reminderCount={upcomingSpecialEvents.length + upcomingHolidays.length}
          onOpenAccountModal={() => setAccountModalOpen(true)}
        />

        <main className="flex-1 min-w-0 min-h-0 overflow-y-auto overflow-x-hidden">
          {/* Banner thông báo cập nhật phiên bản mới (Auto-Update) */}
          {updateAvailable && updateAvailable.hasUpdate && (
            <div className="mx-5 mt-3 px-4 py-2.5 bg-gradient-to-r from-amber-950/80 via-[#131722] to-amber-950/70 border border-amber-500/50 rounded-xl text-xs flex flex-wrap items-center justify-between gap-3 shadow-lg animate-fade-in">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="p-1.5 rounded-lg bg-amber-500/20 text-amber-400 shrink-0">
                  <Sparkles className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="font-bold text-white tracking-wide truncate">
                    Đã có bản cập nhật mới v{updateAvailable.latestVersion}!
                  </p>
                  <p className="text-[11px] text-amber-200/80 truncate">
                    {updateAvailable.changelog || 'Bổ sung tính năng mới & tối ưu trải nghiệm'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openUpdateDownload(updateAvailable.downloadUrl)}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-md transition-all flex items-center gap-1.5"
                >
                  <span>Cập Nhật Ngay</span>
                </button>
                <button
                  type="button"
                  onClick={() => setUpdateAvailable(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-white transition-colors"
                  title="Đóng thông báo"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {dbError && (
            <div className="mx-5 mt-3 px-3.5 py-2 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm">
              ⚠ Lỗi cơ sở dữ liệu: {dbError}
            </div>
          )}
          {renderActiveView()}
        </main>
      </div>

      {/* Bảng lệnh nhanh (Ctrl+K) */}
      <CommandPalette
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        onTabChange={handleTabChange}
        onNavigateCalendar={handleNavigateCalendar}
        onNavigateChart={handleNavigateChart}
        selectedDate={selectedDate}
        onDateChange={setSelectedDate}
        familyMembers={familyMembers}
        accountMode={accountMode}
        onTogglePerson={handleTogglePerson}
        onToggleMember={handleToggleMember}
        onOpenReminder={() => setReminderOpen(true)}
        onOpenAccountModal={() => setAccountModalOpen(true)}
        sidebarCollapsed={sidebarCollapsed}
        onToggleSidebar={toggleSidebar}
      />

      {/* Pop-up Chào Ngày Mới (3/4 màn hình) */}
      <ReminderPopup
        isOpen={reminderOpen}
        onClose={() => setReminderOpen(false)}
        specialEvents={upcomingSpecialEvents}
        holidays={upcomingHolidays}
        onSelectDate={handleSelectReminderDate}
        accountMode={accountMode}
        selfName={currentMember?.name || authSession.displayName}
        selfAvatar={currentMember?.avatar}
      />

      {/* Modal Quản lý Tài khoản & Thành viên Gia đình (Tối đa 5 người) */}
      <AccountSwitchModal
        isOpen={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
        session={authSession}
        accountMode={accountMode}
        onLogout={() => void handleLogout()}
        onStartRegisterNewAccount={() => void handleStartRegisterNewAccount()}
        onMembersChanged={(updated) => setFamilyMembers([...updated])}
      />

      {/* Popup yêu cầu nhập Hồ sơ lá số trước khi dùng tính năng Tử Vi / Trạch Nhật / Duyên Phận */}
      <BirthProfileRequiredModal
        isOpen={Boolean(birthProfileGate)}
        featureName={birthProfileGate?.featureName || 'Tử Vi'}
        targetMember={birthProfileGate?.targetMember || null}
        familyId={authSession.familyId}
        onClose={() => setBirthProfileGate(null)}
        onSaved={(updated) => {
          setFamilyMembers([...updated]);
          const callback = birthProfileGate?.onReady;
          setBirthProfileGate(null);
          callback?.();
        }}
      />
    </div>
  );
};

export default App;
