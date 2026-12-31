import { SectionNavigation } from './Navigation.jsx';
import { CalendarCheck, DatabaseBackup, History, Images, MessageSquareWarning, Moon, SlidersHorizontal, Sun, UsersRound } from 'lucide-react';
import Login from '../platform/auth/Login.jsx';
import Sidebar from './Sidebar.jsx';
import { inventoryViews, compactSidebarQuery, superAdminPages, financePages, fieldPages, sharedPages, workspaceForPage, resolveAccess } from './workspaces.js';
import React, { useEffect, useState } from 'react';
import { trackerLink, trackerScope, titles as trackers } from '../modules/tnv-trackers/calendar/fieldCalendar.js';
import { logout, restoreSession } from '../core/http/httpClient.js';
import { modules } from '../modules/pick-and-mix/shared/modules.js';
const CrudPage = React.lazy(() => import('../modules/pick-and-mix/shared/CrudPage.jsx'));
const SqlImport = React.lazy(() => import('../modules/pick-and-mix/sales/SqlImport.jsx'));
const AccessExport = React.lazy(() => import('../modules/pick-and-mix/promoters/AccessExport.jsx'));
const AnalyticsDashboard = React.lazy(() => import('../modules/pick-and-mix/dashboard/AnalyticsDashboard.jsx'));
const InventoryPage = React.lazy(() => import('../modules/pick-and-mix/inventory/InventoryPage.jsx'));
const InventoryManagementPage = React.lazy(() => import('../modules/pick-and-mix/inventory/InventoryManagementPage.jsx'));
const PromoterManagerDashboard = React.lazy(() => import('../modules/pick-and-mix/dashboard/PromoterManagerDashboard.jsx'));
const AdminsPage = React.lazy(() => import('../platform/admins/AdminsPage.jsx'));
const PresencePage = React.lazy(() => import('../modules/pick-and-mix/presence/PresencePage.jsx'));
const PromoterIssues = React.lazy(() => import('../modules/pick-and-mix/promoters/PromoterIssues.jsx'));
const PromoterPhotosPage = React.lazy(() => import('../modules/pick-and-mix/promoters/PromoterPhotosPage.jsx'));
const EventManagementPage = React.lazy(() => import('../platform/events/EventManagementPage.jsx'));
const BackupPage = React.lazy(() => import('../platform/backup/BackupPage.jsx'));
const MinimumStockSettings = React.lazy(() => import('../modules/pick-and-mix/inventory/MinimumStockSettings.jsx'));
const SettingsPage = React.lazy(() => import('../platform/settings/SettingsPage.jsx'));
const FinancePage = React.lazy(() => import('../modules/finance/records/FinancePage.jsx'));
const IncentivesPage = React.lazy(() => import('../modules/pick-and-mix/incentives/IncentivesPage.jsx'));
const FieldOpsDashboard = React.lazy(() => import('../modules/tnv-trackers/dashboard/FieldOpsDashboard.jsx'));
import { businessDateKey } from '../core/businessTime.js';
import useTheme from './useTheme.js';

const FieldTrackers = React.lazy(() => import('../modules/tnv-trackers/trackers/FieldTrackers.jsx'));
const AccountApprovals = React.lazy(() => import('../modules/tnv-trackers/AccountApprovals.jsx'));
const FieldMasters = React.lazy(() => import('../modules/tnv-trackers/masters/FieldMasters.jsx'));
const employeeSections = [
  ['presence', 'Attendance', CalendarCheck],
  ['promoters', 'Promoters', UsersRound],
  ['promoter-photos', 'Photos', Images],
  ['promoter-issues', 'Issues', MessageSquareWarning],
];
const settingsSections = [
  ['settings', 'General', SlidersHorizontal],
  ['events', 'Event Management', History],
  ['backup', 'Backup', DatabaseBackup],
];

const isLocalHost = import.meta.env.DEV ||
  (typeof window !== 'undefined' && ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname));

function DebugRibbon() {
  return isLocalHost ? <div className="debug-ribbon" aria-hidden="true">DEBUG</div> : null;
}

function ThemeSwitch({ theme, toggleTheme }) {
  const dark = theme === 'dark';
  return <button type="button" className="theme-switch" role="switch" aria-label="Dark mode"
    aria-checked={dark} title={dark ? 'Switch to light mode' : 'Switch to dark mode'} onClick={toggleTheme}>
    {dark ? <Moon aria-hidden="true" /> : <Sun aria-hidden="true" />}
    <span className="theme-label">Dark mode</span>
    <span className="theme-track" aria-hidden="true" />
  </button>;
}

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const [user, setUser] = useState(null);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [sessionError, setSessionError] = useState('');
  const [sessionAttempt, setSessionAttempt] = useState(0);
  const [active, setActive] = useState('dashboard');
  const [trackerQuery, setTrackerQuery] = useState('');
  const [activeWorkspace, setActiveWorkspace] = useState('operations');
  const [createPromoter, setCreatePromoter] = useState(false);
  const [fieldYear, setFieldYear] = useState(() => Number(businessDateKey().slice(0,4)));
  const [collapsed, setCollapsed] = useState(() => window.matchMedia(compactSidebarQuery).matches);
  const [revision, setRevision] = useState(0);
  const [accessCandidate, setAccessCandidate] = useState(null);
  useEffect(() => {
    let active = true;
    setSessionLoading(true);
    setSessionError('');
    restoreSession().then(restored => { if (active) setUser(restored); })
      .catch(() => { if (active) setSessionError('Unable to reconnect to the server. Your session has been kept.'); })
      .finally(() => { if (active) setSessionLoading(false); });
    const sync = event => {
      setUser(event.detail);
      setSessionError('');
      setAccessCandidate(null);
    };
    window.addEventListener('kiosk-session-changed', sync);
    return () => { active = false; window.removeEventListener('kiosk-session-changed', sync); };
  }, [sessionAttempt]);
  useEffect(() => {
    const sync = () => {
      const hash = location.hash.slice(1);
      const [route, query] = hash.split('?', 2);
      const isTracker = Object.hasOwn(trackers,route);
      const key = isTracker ? route : hash === 'promoter-breaks' ? 'presence' : hash === 'promoters-new' ? 'promoters' : hash;
      setTrackerQuery(isTracker ? query ?? '' : '');
      if (hash === 'promoter-breaks') window.history.replaceState(null, '', '#presence');
      setCreatePromoter(hash === 'promoters-new');
      if (!sharedPages.includes(key) || key === 'field-users') setActiveWorkspace(workspaceForPage(key));
      setActive(superAdminPages.includes(key) || fieldPages.includes(key) || financePages.includes(key) || key === 'promoter-issues' || key === 'promoter-photos' || Object.hasOwn(inventoryViews, key) || Object.hasOwn(modules, key) ? key : 'dashboard');
    };
    sync(); window.addEventListener('hashchange', sync); return () => window.removeEventListener('hashchange', sync);
  }, []);
  useEffect(() => {
    const compact = window.matchMedia(compactSidebarQuery);
    const sync = event => setCollapsed(event.matches);
    compact.addEventListener('change', sync);
    return () => compact.removeEventListener('change', sync);
  }, []);
  if (sessionLoading || (sessionError && !user)) return <><DebugRibbon /><main className="login"><section className="loginbox"><div className="loginbody">
    <h1>{sessionLoading ? 'Restoring your session…' : 'Connection unavailable'}</h1>
    {sessionError && <><p role="alert">{sessionError}</p><button className="blue" onClick={() => setSessionAttempt(value => value + 1)}>Retry connection</button></>}
  </div></section></main></>;
  const themeSwitch = <ThemeSwitch theme={theme} toggleTheme={toggleTheme} />;
  if (!user) return <><DebugRibbon /><Login onLogin={account => {
    setUser(account);
    const landing = { FINANCE: 'finance', ASM: 'field-dashboard', HO: 'field-dashboard', BRAND_MANAGER: 'visibility', PROMOTER_MANAGER: 'dashboard', INVENTORY_MANAGER: 'dashboard' }[account.role];
    if (landing) { setActive(landing); setActiveWorkspace(workspaceForPage(landing)); window.location.hash = landing; }
  }} themeSwitch={themeSwitch} /></>;
  const access = resolveAccess(user.role, active);
  const { page, isSuperAdmin, isPromoterManager, isInventoryManager, canTrack, canManageField, canUseFinance } = access;
  const currentTrackerQuery = page === active ? trackerQuery : '';
  const inventoryView = inventoryViews[page];
  const employeePage = employeeSections.some(([value]) => value === page);
  const settingsPage = settingsSections.some(([value]) => value === page);
  const employeeNavigation = <SectionNavigation label="Employee sections" page={page} sections={employeeSections} />;
  const settingsNavigation = <SectionNavigation label="Settings sections" page={page} sections={settingsSections} />;
  const workspace = isSuperAdmin && sharedPages.includes(page) ? activeWorkspace : workspaceForPage(page);
  const imported = () => setRevision(value => value + 1);
  return <div className={`shell${collapsed ? ' collapsed' : ''}`}>
    <DebugRibbon />
    <Sidebar access={access} workspace={workspace} collapsed={collapsed} setCollapsed={setCollapsed}
      currentTrackerQuery={currentTrackerQuery} employeePage={employeePage} settingsPage={settingsPage}
      inventoryView={inventoryView} themeSwitch={themeSwitch} onSignOut={async () => {
        try { await logout(); setSessionError(''); } catch { setSessionError('Unable to sign out. Reconnect and try again.'); }
      }} />
    <main className="content">
      {sessionError && <p className="error" role="alert">{sessionError}</p>}
      <React.Suspense fallback={<p role="status">Loading…</p>}>
      {page === 'finance-dashboard' && canUseFinance ? <FinancePage key={user.id}/> :
        page === 'field-dashboard' && canTrack ? <React.Suspense fallback={<p role="status">Loading dashboard…</p>}><FieldOpsDashboard key={user.id} year={fieldYear} setYear={setFieldYear}/></React.Suspense> :
        page === 'field-approvals' && isSuperAdmin ? <AccountApprovals key={user.id}/> :
        page === 'brand-master' && canManageField ? <React.Suspense fallback={<p role="status">Loading brands…</p>}><FieldMasters key={user.id} user={user}/></React.Suspense> :
        Object.hasOwn(trackers,page) && canTrack ? <React.Suspense fallback={<p role="status">Loading tracker…</p>}>
          <FieldTrackers key={user.id+page} user={user} tracker={page} selectedYear={fieldYear} onYearChange={setFieldYear}
            routeFilters={trackerScope(page,currentTrackerQuery)}
            onRouteFiltersChange={filters => { window.location.hash = trackerLink(page,filters); }} />
        </React.Suspense> :
        page === 'finance' ? <FinancePage key={user.id} /> : page === 'dashboard' ? (isPromoterManager ? <PromoterManagerDashboard key={user.id} /> :
        isInventoryManager ? <InventoryManagementPage key={user.id} managerView /> :
          <React.Suspense fallback={<p role="status">Loading dashboard…</p>}>
            <AnalyticsDashboard revision={revision} />
          </React.Suspense>) :
        ['admins', 'users', 'field-users'].includes(page) ? <AdminsPage key={page} /> :
        page === 'incentives' ? <IncentivesPage key={user.id}/> :
        page === 'inventory-management' ? <InventoryManagementPage key={user.id} /> :
        page === 'backup' ? <BackupPage key={user.id} navigation={settingsNavigation} /> :
        page === 'settings' ? <SettingsPage key={user.id} navigation={settingsNavigation}><MinimumStockSettings /></SettingsPage> :
        page === 'events' ? <EventManagementPage SqlImport={SqlImport} onImported={imported} navigation={settingsNavigation} /> :
        page === 'presence' ? <PresencePage navigation={employeeNavigation} /> :
        page === 'promoter-issues' ? <React.Suspense fallback={<>{employeeNavigation}<p role="status">Loading issues…</p></>}>
          <PromoterIssues navigation={employeeNavigation} />
        </React.Suspense> :
        page === 'promoter-photos' ? <PromoterPhotosPage navigation={employeeNavigation} /> :
        inventoryView ? <InventoryPage key={`inventory-${revision}`} view={inventoryView} /> : <>
          <div className="pagehead"><h1>{employeePage ? 'Employee' : modules[page].title}</h1></div>
          {employeePage && employeeNavigation}
          {page === 'sales' && <SqlImport onImported={imported} />}
          <CrudPage key={`${page}-${revision}-${createPromoter}`} config={modules[page]} startCreating={isSuperAdmin && createPromoter && page === 'promoters'}
            canEditSales={page === 'sales' && isSuperAdmin}
            onExportAccess={page === 'promoters' ? setAccessCandidate : undefined} />
          {page === 'promoters' && accessCandidate && <AccessExport key={`${accessCandidate.id}-${revision}`} candidate={accessCandidate} revision={revision} onClose={() => setAccessCandidate(null)} />}
        </>}
      </React.Suspense>
    </main>
  </div>;
}
