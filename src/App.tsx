import { lazy, Suspense, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  Activity, AlertTriangle, ArrowUpRight, Bell, BriefcaseBusiness, Building2,
  CalendarDays, Check, ChevronRight, CircleHelp, Clock3, CreditCard,
  FileBarChart, FileText, Fingerprint, Globe2, LayoutDashboard, LifeBuoy, MapPinned,
  Menu, MoreHorizontal, Search, Settings2, Shield, ShieldCheck, Sparkles, Users, LogOut,
  Wallet, X, Zap, BadgeCheck, ClipboardList, Route, ScanLine,
} from "lucide-react";
import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { demoActivity, demoAttention, demoMetrics, demoTrend } from "./data/demo";
import type { PortalKind } from "./types";
const ModuleWorkspace = lazy(() => import("./features/modules/ModuleWorkspace"));
const LiveOperationsPage = lazy(() => import("./features/location/LiveOperationsPage"));
const RouteTerritoryManagementPage = lazy(() => import("./features/location/RouteTerritoryManagementPage"));
const DeviceManagementPage = lazy(() => import("./features/devices/DeviceManagementPage"));
const AttendanceManagementPage = lazy(() => import("./features/attendance/AttendanceManagementPage"));
const ScheduleManagementPage = lazy(() => import("./features/scheduling/ScheduleManagementPage"));
const LeadManagementPage = lazy(() => import("./features/crm/LeadManagementPage"));
const CampaignManagementPage = lazy(() => import("./features/crm/CampaignManagementPage"));
const HRManagementPage = lazy(() => import("./features/hr/HRManagementPage"));
const DocumentsPayrollPage = lazy(() => import("./features/hr/DocumentsPayrollPage"));
const EmployeeSelfServicePage = lazy(() => import("./features/employee/EmployeeSelfServicePage"));
const CustomerPortal = lazy(() => import("./features/customer/CustomerPortal"));
const CustomerQrIssuerPage = lazy(() => import("./features/customer/CustomerQrIssuerPage"));
const InvestigationCentrePage = lazy(() => import("./features/investigations/InvestigationCentrePage"));
const SupportDeskPage = lazy(() => import("./features/support/SupportDeskPage"));
const NotificationInboxPage = lazy(() => import("./features/notifications/NotificationInboxPage"));
const ReportsAnalyticsPage = lazy(() => import("./features/reports/ReportsAnalyticsPage"));
const PlatformPortal = lazy(() => import("./features/platform/PlatformPortal"));
const PlatformAdministrationPage = lazy(() => import("./features/platform/PlatformAdministrationPage"));
const PlatformSupportDeskPage = lazy(() => import("./features/platform/PlatformSupportDeskPage"));
const PlatformBillingInvoicesPage = lazy(() => import("./features/platform/PlatformBillingInvoicesPage"));
const PlatformSubscriptionsPage = lazy(() => import("./features/platform/PlatformSubscriptionsPage"));
const TenantBillingInvoicesPage = lazy(() => import("./features/billing/TenantBillingInvoicesPage"));
import { getDashboardOverview } from "./features/dashboard/dashboardApi";
import PwaUpdatePrompt from "./components/PwaUpdatePrompt";
import { getNotifications } from "./features/notifications/notificationApi";
import { getNavigation, roleFallbackModules } from "./lib/navigation";
import LoginPage from "./features/auth/LoginPage";
import { getCurrentSession, signOut, type ValidatedSession } from "./lib/session";

const navGroups = [
  { title: "WORKSPACE", items: [
    { label: "Overview", icon: LayoutDashboard },
    { label: "Live operations", icon: MapPinned },
    { label: "Employees", icon: Users },
    { label: "Attendance", icon: Clock3 },
    { label: "Schedules & shifts", icon: CalendarDays },
  ]},
  { title: "FIELD INTELLIGENCE", items: [
    { label: "Customers & visits", icon: BriefcaseBusiness },
    { label: "Routes & territories", icon: Route },
    { label: "Tasks & campaigns", icon: ClipboardList },
    { label: "Verification", icon: ScanLine },
  ]},
  { title: "CONTROL CENTRE", items: [
    { label: "Risk & investigations", icon: ShieldCheck },
    { label: "Audit log", icon: Fingerprint },
    { label: "Expenses & incentives", icon: Wallet },
    { label: "Reports & analytics", icon: FileBarChart },
  ]},
  { title: "ORGANISATION", items: [
    { label: "Branches", icon: Building2 }, { label: "Departments", icon: Users },
    { label: "Territories", icon: MapPinned }, { label: "Company policies", icon: Settings2 },
    { label: "Roles & permissions", icon: ShieldCheck },
    { label: "Employee devices", icon: Fingerprint }, { label: "Authentication sessions", icon: Shield },
  ]},
  { title: "SCHEDULING & PRIVACY", items: [
    { label: "Leave & breaks", icon: CalendarDays }, { label: "Privacy & compliance", icon: Shield },
  ]},
  { title: "LOCATION INTELLIGENCE", items: [
    { label: "Geofences", icon: MapPinned }, { label: "Activity timeline", icon: Activity },
  ]},
  { title: "CUSTOMER & VERIFICATION", items: [
    { label: "Customer QR codes", icon: ScanLine }, { label: "Dynamic verification", icon: BadgeCheck },
    { label: "Visit evidence", icon: FileBarChart }, { label: "Customer discovery", icon: BriefcaseBusiness },
    { label: "Visit lifecycle", icon: Route },
  ]},
  { title: "ANTI-FRAUD INTELLIGENCE", items: [
    { label: "Fraud rules", icon: Shield }, { label: "Device integrity", icon: Fingerprint },
    { label: "Identity verification", icon: BadgeCheck }, { label: "Collusion patterns", icon: Users },
    { label: "Evidence & audit", icon: FileBarChart }, { label: "Risk scoring", icon: Activity },
    { label: "Investigation centre", icon: ShieldCheck },
  ]},
  { title: "HR & PEOPLE", items: [
    { label: "HR & payroll", icon: Wallet }, { label: "Document lifecycle", icon: FileText }, { label: "Payroll periods", icon: Wallet }, { label: "Office attendance", icon: MapPinned },
    { label: "Employee onboarding", icon: Users }, { label: "Approvals", icon: Check },
    { label: "Tickets", icon: LifeBuoy }, { label: "Territory analytics", icon: FileBarChart },
    { label: "My requests", icon: CalendarDays }, { label: "My payslips", icon: Wallet }, { label: "My documents", icon: FileBarChart },
  ]},
  { title: "BUSINESS PERFORMANCE", items: [
    { label: "Campaigns", icon: BriefcaseBusiness }, { label: "Leads & sales", icon: Activity },
    { label: "Performance analytics", icon: FileBarChart }, { label: "Daily reports", icon: ClipboardList },
    { label: "Reimbursements", icon: Wallet }, { label: "Incentives", icon: CreditCard },
    { label: "Notifications", icon: Bell }, { label: "Advanced analytics", icon: Activity },
  ]},
];

const customerNav = [
  { title: "YOUR BUSINESS", items: [
    { label: "Visit history", icon: BadgeCheck },
    { label: "Business locations", icon: Building2 },
    { label: "Business profile", icon: BriefcaseBusiness },
  ]},
  { title: "SUPPORT", items: [
    { label: "Help & support", icon: CircleHelp },
  ]},
];

const platformNav = [
  { title: "PLATFORM", items: [
    { label: "Platform overview", icon: LayoutDashboard },
    { label: "Companies", icon: Building2 },
    { label: "Subscriptions", icon: CreditCard },
    { label: "Billing & invoices", icon: FileText },
    { label: "Usage & infrastructure", icon: Activity },
    { label: "Security centre", icon: Shield },
    { label: "Global audit log", icon: Fingerprint },
    { label: "Support desk", icon: LifeBuoy },
    { label: "Platform announcements", icon: Bell },
    { label: "Security & compliance", icon: ShieldCheck },
  ]},
];

const iconMap: Record<string, typeof Users> = {
  users: Users, "badge-check": BadgeCheck, clock: Clock3, "shield-alert": AlertTriangle,
};

function DashboardApp({session,onLogout}:{session:ValidatedSession;onLogout:()=>void}) {
  const portal: PortalKind = session.role === "FieldGuard Super Admin" ? "platform" : session.role === "Customer" ? "customer" : "company";
  const role = session.role;
  const [active, setActive] = useState(() => portal === "customer" ? "Visit history" : portal === "platform" ? "Platform overview" : "Overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [globalSearch,setGlobalSearch] = useState("");
  const [noticeOpen, setNoticeOpen] = useState(false);
  const navigationQuery = useQuery({ queryKey: ["identity-navigation"], queryFn: getNavigation, retry: false, staleTime: 60_000 });
  const dashboardQuery = useQuery({ queryKey: ["dashboard-overview"], queryFn: getDashboardOverview, enabled: portal === "company", retry: false, staleTime: 30_000 });
  const notificationsQuery = useQuery({ queryKey: ["notifications-preview"], queryFn: () => getNotifications(10), enabled: noticeOpen, retry: false, staleTime: 15_000 });
  useEffect(()=>{
    const handleShortcut=(event:KeyboardEvent)=>{
      if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==="k"){event.preventDefault();setSearchOpen(true);}
      if(event.key==="Escape"){setSearchOpen(false);setNoticeOpen(false);}
    };
    window.addEventListener("keydown",handleShortcut);
    return ()=>window.removeEventListener("keydown",handleShortcut);
  },[]);

  const moduleIdByLabel: Record<string,string> = {
    "Overview":"overview","Live operations":"live-operations","Employees":"employees","Billing & invoices":"billing-invoices",
    "Attendance":"attendance","Schedules & shifts":"schedules","Customers & visits":"customers-visits",
    "Routes & territories":"routes","Tasks & campaigns":"tasks","Verification":"verification",
    "Risk & investigations":"risk","Expenses & incentives":"expenses","Reports & analytics":"reports",
    "Settings":"settings","Privacy & compliance":"privacy","Audit log":"audit","Platform announcements":"announcements","Security & compliance":"compliance","Branches":"branches","Departments":"departments","Territories":"territories","Company policies":"policies","Roles & permissions":"roles","Employee devices":"devices","Authentication sessions":"sessions","Leave & breaks":"leave","Geofences":"geofences","Activity timeline":"activity","Customer QR codes":"customer-qr","Dynamic verification":"dynamic-verification","Visit evidence":"visit-evidence","Customer discovery":"customer-discovery","Visit lifecycle":"visit-lifecycle","Fraud rules":"fraud-rules","Device integrity":"device-integrity","Identity verification":"identity-verification","Collusion patterns":"collusion","Evidence & audit":"evidence-audit","Risk scoring":"risk-scoring","Investigation centre":"investigations","Campaigns":"campaigns","Leads & sales":"sales","Performance analytics":"performance","Daily reports":"daily-reports","Reimbursements":"reimbursements","Incentives":"incentives","Notifications":"notifications","Advanced analytics":"advanced-analytics","HR & payroll":"hr-payroll","Document lifecycle":"hr-payroll","Payroll periods":"hr-payroll","Office attendance":"office-attendance","Employee onboarding":"employee-onboarding","Approvals":"hr-approvals","Tickets":"tickets","Territory analytics":"territory-analytics","My requests":"my-requests","My payslips":"my-payslips","My documents":"my-documents"
  };
  const allowedForRole = roleFallbackModules[role] ?? [];
  const roleFilteredNav = navGroups.map(group => ({
    ...group,
    items: group.items.filter(item => item.label === "Overview" || allowedForRole.includes(moduleIdByLabel[item.label] ?? "")),
  })).filter(group => group.items.length > 0);
  const navIconMap: Record<string, typeof Users> = {
    dashboard: LayoutDashboard, map: MapPinned, employees: Users, attendance: Clock3,
    schedules: CalendarDays, customers: BriefcaseBusiness, routes: Route, tasks: ClipboardList,
    verification: ScanLine, risk: ShieldCheck, expenses: Wallet, reports: FileBarChart,
    settings: Settings2, support: CircleHelp, companies: Building2, subscriptions: CreditCard,
    security: Shield, audit: Fingerprint, announcements: Bell, compliance: ShieldCheck,
    "layout-dashboard": LayoutDashboard, "map-pinned": MapPinned, "briefcase-business": BriefcaseBusiness,
    "calendar-days": CalendarDays, "shield-check": ShieldCheck, "scan-line": ScanLine,
    "file-bar-chart": FileBarChart, fingerprint: Fingerprint, "credit-card": CreditCard,
    "life-buoy": LifeBuoy, "settings-2": Settings2, "badge-check": BadgeCheck,
    "circle-help": CircleHelp, wallet: Wallet, route: Route, bell: Bell, "globe-2": Globe2,
  };
  const serverNavGroups = navigationQuery.data?.items.reduce<Array<{title:string;items:Array<{label:string;icon:typeof Users}>}>>((acc,item) => {
    let group = acc.find(entry => entry.title === item.group);
    if (!group) { group = { title: item.group, items: [] }; acc.push(group); }
    group.items.push({ label: item.label, icon: navIconMap[item.icon.toLowerCase()] ?? Activity });
    return acc;
  }, []) ?? [];
  const serverNavGroupsWithPeopleOps = serverNavGroups.map(group => ({ ...group, items: [...group.items] }));
  if (allowedForRole.includes("hr-payroll")) {
    let peopleGroup = serverNavGroupsWithPeopleOps.find(group => /hr|people|human resources/i.test(group.title));
    if (!peopleGroup) {
      peopleGroup = { title: "HR & PEOPLE", items: [] };
      serverNavGroupsWithPeopleOps.push(peopleGroup);
    }
    if (!peopleGroup.items.some(item => item.label === "Document lifecycle")) peopleGroup.items.push({ label: "Document lifecycle", icon: FileText });
    if (!peopleGroup.items.some(item => item.label === "Payroll periods")) peopleGroup.items.push({ label: "Payroll periods", icon: Wallet });
  if (allowedForRole.includes("billing-invoices")) {
    let billingGroup = serverNavGroupsWithPeopleOps.find(group => /organisation|organization|finance|billing/i.test(group.title));
    if (!billingGroup) { billingGroup = { title: "ACCOUNT & BILLING", items: [] }; serverNavGroupsWithPeopleOps.push(billingGroup); }
    if (!billingGroup.items.some(item => item.label === "Billing & invoices")) billingGroup.items.push({ label: "Billing & invoices", icon: FileText });
  }
  }
  const groups = portal === "platform" ? platformNav : portal === "customer" ? customerNav : serverNavGroups.length ? serverNavGroupsWithPeopleOps : roleFilteredNav;
  const showHomeDashboard = portal === "company" && active === "Overview";
  const title = active === "Overview" || active === "Platform overview" ? `Good morning, ${session.displayName.split(" ")[0]}` : active;
  const subtitle = portal === "platform"
    ? "Your platform command centre. Here's what's happening across AurqythGuard."
    : portal === "customer"
      ? "A secure space to confirm visits and manage your business verification."
      : "Your field operations at a glance. Here's the pulse of your organisation.";

  const portalName = portal === "platform" ? "Platform console" : portal === "customer" ? "Customer verification" : "Company workspace";
  const metrics = dashboardQuery.data?.metrics ?? (import.meta.env.DEV ? demoMetrics : []);
  const activity = dashboardQuery.data?.activity ?? (import.meta.env.DEV ? demoActivity : []);
  const trend = dashboardQuery.data?.trend ?? (import.meta.env.DEV ? [...demoTrend] : []);
  const dashboardSummary = dashboardQuery.data?.summary ?? (import.meta.env.DEV ? {totalVisits:7050,changePercent:14.8} : undefined);
  const teamPulse = dashboardQuery.data?.teamPulse ?? (import.meta.env.DEV ? {score:96.8,onDuty:1142,totalEmployees:1284,approvedBreaks:86,awaitingCheckIn:56,statusLabel:"Excellent momentum",description:"Your field operations are performing above target."} : undefined);
  const attention = dashboardQuery.data?.attention ?? (import.meta.env.DEV ? demoAttention : undefined);
  const pulseScore = teamPulse?.score ?? 0;
  const todayLabel = new Intl.DateTimeFormat("en-IN",{weekday:"long",day:"2-digit",month:"short",year:"numeric"}).format(new Date()).toUpperCase();

  const pageLabel = active === "Overview" ? "Overview" : active;

  return (
    <div className="app-shell">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />
      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <div className="brand-row">
          <div className="brand-mark"><Shield size={21} strokeWidth={2.2} /></div>
          <div className="brand-copy"><span>AURQYTH<span className="brand-accent">GUARD</span></span><small>FIELD INTELLIGENCE</small></div>
          <button className="icon-button sidebar-close" onClick={() => setSidebarOpen(false)} aria-label="Close navigation"><X size={18}/></button>
        </div>
        <div className="workspace-switch">
          <div className="workspace-avatar">{portal === "platform" ? <Globe2 size={17}/> : portal === "customer" ? <BadgeCheck size={17}/> : <Building2 size={17}/>}</div>
          <div className="workspace-info"><strong>{portalName}</strong><span>{portal === "platform" ? "Global access" : portal === "customer" ? "Verified customer" : (session.branchName ?? "Tenant workspace")}</span></div>
          
        </div>
        <div className="nav-scroll">
          {groups.map((group) => (
            <div className="nav-group" key={group.title}>
              <div className="nav-heading">{group.title}</div>
              {group.items.map((item) => {
                const Icon = item.icon;
                const selected = active === item.label || (active === "Overview" && item.label === "Overview");
                return <button key={item.label} className={`nav-item ${selected ? "nav-active" : ""}`} onClick={() => { setActive(item.label); setSidebarOpen(false); }}>
                  <Icon size={17} strokeWidth={1.8}/><span>{item.label}</span>
                  {item.label === "Risk & investigations" && <i className="nav-count">7</i>}
                </button>;
              })}
            </div>
          ))}
          {portal === "company" && <div className="nav-group"><div className="nav-heading">PREFERENCES</div>
            {allowedForRole.includes("settings") && <button className={`nav-item ${active === "Settings" ? "nav-active" : ""}`} onClick={() => setActive("Settings")}><Settings2 size={17}/><span>Settings</span></button>}
            <button className={`nav-item ${active === "Help & support" ? "nav-active" : ""}`} onClick={() => setActive("Help & support")}><CircleHelp size={17}/><span>Help & support</span></button>
          </div>}
        </div>
        <div className="sidebar-bottom">
          <div className="upgrade-card">
            <div className="upgrade-icon"><Sparkles size={16}/></div>
            <strong>Unlock more intelligence</strong>
            <p>Explore advanced insights for your field teams.</p>
            <button onClick={() => setActive("Plans & features")}>Explore features <ChevronRight size={14}/></button>
          </div>
          <div className="profile-row">
            <div className="profile-avatar">{session.displayName.split(" ").map(part=>part[0]).slice(0,2).join("").toUpperCase()}</div>
            <div className="profile-info"><strong>{session.displayName}</strong><span>{role}</span></div>
            <button className="icon-button profile-more" onClick={onLogout} aria-label="Sign out"><LogOut size={16}/></button>
          </div>
        </div>
      </aside>
      {sidebarOpen && <button className="mobile-scrim" aria-label="Close menu" onClick={() => setSidebarOpen(false)} />}

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-button mobile-menu" onClick={() => setSidebarOpen(true)} aria-label="Open navigation"><Menu size={20}/></button>
            <div className="breadcrumb"><span>Workspace</span><ChevronRight size={14}/><strong>{pageLabel}</strong></div>
          </div>
          <div className="topbar-actions">
            <button className="search-trigger" onClick={() => setSearchOpen(!searchOpen)}><Search size={16}/><span>Search anything</span><kbd>⌘ K</kbd></button>
            <button className="icon-button notification-button" onClick={() => setNoticeOpen(!noticeOpen)} aria-label="Notifications" title="Open notification preview"><Bell size={18}/><i/></button>
            <div className="top-divider"/>
            <div className="role-menu-wrap"><div className="role-trigger"><div className="mini-avatar">{session.displayName.split(" ").map(part=>part[0]).slice(0,2).join("").toUpperCase()}</div><span>{role}</span></div></div>
          </div>
        </header>

        <div className={`content-wrap portal-${portal}`}>
          <section className={`welcome-row ${!showHomeDashboard ? "portal-hidden" : ""}`}>
            <div><div className="eyebrow"><span className="pulse-dot"/>{portal === "platform" ? "PLATFORM STATUS · OPERATIONAL" : `${todayLabel} · LIVE OVERVIEW`}</div>
              <h1>{title}<span className="title-period">.</span></h1><p>{subtitle}</p></div>
            <div className="welcome-actions"><button className="button-secondary" onClick={() => setActive("Reports & analytics")}><FileBarChart size={15}/> Open reports</button><button className="button-primary" onClick={() => setActive(portal === "platform" ? "Companies" : "Employees")}><Zap size={15}/> {portal === "platform" ? "Manage tenants" : "Quick action"}</button></div>
          </section>

          {searchOpen && <div className="search-panel"><Search size={17}/><input autoFocus value={globalSearch} placeholder="Search employees, customers, visits, reports..." onChange={e=>setGlobalSearch(e.target.value)} onKeyDown={e=>{if(e.key==="Escape")setSearchOpen(false);if(e.key==="Enter"&&globalSearch.trim()){setActive("Global search");setSearchOpen(false);}}}/><kbd>ESC</kbd></div>}
          {noticeOpen && <div className="notice-panel"><div className="notice-head"><strong>Notifications</strong><span>{notificationsQuery.data?.filter(item=>!item.read).length ?? "—"} unread</span><button onClick={() => { setActive("Notifications"); setNoticeOpen(false); }}>View inbox</button></div>{notificationsQuery.isLoading?<div className="notice-empty">Loading notifications…</div>:notificationsQuery.isError?<div className="notice-empty">Notifications are temporarily unavailable.</div>:notificationsQuery.data?.length?notificationsQuery.data.map(item=><div className="notice-item" key={item.id}><i className={`notice-${item.severity}`}/><div><strong>{item.title}</strong><span>{item.message}</span><small>{new Date(item.createdAt).toLocaleString()}</small></div></div>):<div className="notice-empty">You are all caught up.</div>}</div>}

          <Suspense fallback={<div className="page-loading" role="status" aria-live="polite">Loading workspace…</div>}>
          {portal === "customer" ? (
            <CustomerPortal activeSection={active} />
          ) : portal === "platform" && active === "Platform overview" ? (
            <PlatformPortal onNavigate={setActive} />
          ) : portal === "platform" && active === "Support desk" ? (
            <PlatformSupportDeskPage />
          ) : portal === "platform" && active === "Subscriptions" ? (
            <PlatformSubscriptionsPage />
          ) : portal === "platform" && active === "Billing & invoices" ? (
            <PlatformBillingInvoicesPage />
          ) : portal === "platform" ? (
            <PlatformAdministrationPage activeSection={active} />
          ) : portal === "company" && active === "Customer QR codes" ? (
            <CustomerQrIssuerPage />
          ) : portal === "company" && active === "Live operations" ? (
            <LiveOperationsPage />
          ) : portal === "company" && active === "Employee devices" ? (
            <DeviceManagementPage />
          ) : portal === "company" && role === "Field Employee" && active === "Attendance" ? (
            <EmployeeSelfServicePage initialTab="attendance" />
          ) : portal === "company" && active === "Attendance" ? (
            <AttendanceManagementPage />
          ) : portal === "company" && active === "Schedules & shifts" ? (
            <ScheduleManagementPage />
          ) : portal === "company" && active === "Routes & territories" ? (
            <RouteTerritoryManagementPage initialTab="routes" />
          ) : portal === "company" && active === "Territories" ? (
            <RouteTerritoryManagementPage initialTab="territories" />
          ) : portal === "company" && active === "Leads & sales" ? (
            <LeadManagementPage />
          ) : portal === "company" && active === "Campaigns" ? (
            <CampaignManagementPage />
          ) : portal === "company" && active === "Notifications" ? (
            <NotificationInboxPage />
          ) : portal === "company" && ["Reports & analytics", "Performance analytics", "Daily reports", "Advanced analytics", "Territory analytics"].includes(active) ? (
            <ReportsAnalyticsPage reportKind={active === "Performance analytics" ? "performance" : active === "Daily reports" ? "daily" : active === "Advanced analytics" ? "advanced" : active === "Territory analytics" ? "territory" : "overview"} />
          ) : portal === "company" && active === "Investigation centre" ? (
            <InvestigationCentrePage />
          ) : portal === "company" && active === "Tickets" && role !== "Field Employee" ? (
            <SupportDeskPage />
          ) : portal === "company" && role === "Field Employee" && (active === "My requests" || active === "Leave & breaks") ? (
            <EmployeeSelfServicePage initialTab="requests" />
          ) : portal === "company" && role === "Field Employee" && active === "My payslips" ? (
            <EmployeeSelfServicePage initialTab="payslips" />
          ) : portal === "company" && role === "Field Employee" && active === "My documents" ? (
            <EmployeeSelfServicePage initialTab="documents" />
          ) : portal === "company" && role === "Field Employee" && active === "Tickets" ? (
            <EmployeeSelfServicePage initialTab="tickets" />
          ) : portal === "company" && role === "Field Employee" && active === "Expenses & incentives" ? (
            <EmployeeSelfServicePage initialTab="requests" initialRequestType="claim" />
          ) : portal === "company" && ["Company Owner","Company Admin","HR Admin"].includes(role) && active === "Performance analytics" ? (
            <HRManagementPage initialTab="performance" allowedTabs={["performance"]} />
          ) : portal === "company" && active === "Document lifecycle" ? (
            <DocumentsPayrollPage initialTab="documents" />
          ) : portal === "company" && active === "Payroll periods" ? (
            <DocumentsPayrollPage initialTab="payroll" />
          ) : portal === "company" && ["HR & payroll","Office attendance","Employee onboarding","Approvals"].includes(active) ? (
            <HRManagementPage initialTab={active === "Office attendance" ? "office" : active === "Employee onboarding" ? "onboarding" : active === "Approvals" ? "requests" : active === "Tickets" ? "tickets" : active === "Territory analytics" ? "territory" : "payroll"} allowedTabs={role === "Regional Manager" ? ["tickets","territory"] : role === "Finance Manager" ? ["payroll","requests","tickets"] : role === "Field Manager" ? ["requests","tickets"] : role === "HR Admin" ? ["office","requests","payroll","onboarding","documents","performance","tickets"] : ["office","requests","payroll","onboarding","documents","performance","tickets","territory"]} />
          ) : portal === "company" && active === "Billing & invoices" ? (
            <TenantBillingInvoicesPage />
          ) : portal === "company" && active === "Overview" ? null : (
            <ModuleWorkspace key={active} moduleName={active === "Overview" ? "Platform overview" : active} initialSearch={active === "Global search" ? globalSearch : ""} />
          )}
          </Suspense>
          {showHomeDashboard && dashboardQuery.isError && <div className="dashboard-alert"><AlertTriangle size={15}/><span>Dashboard data could not be loaded from the API.</span><button onClick={()=>dashboardQuery.refetch()}>Retry</button></div>}
          <section className={`metric-grid ${!showHomeDashboard ? "portal-hidden" : ""}`}>
            {metrics.map((metric, index) => {
              const Icon = iconMap[metric.icon] ?? Activity;
              return <motion.article className="metric-card glass-panel" key={metric.label} initial={{opacity:0,y:14}} animate={{opacity:1,y:0}} transition={{delay:index*.07,duration:.38}}>
                <div className="metric-top"><div className={`metric-icon metric-icon-${metric.tone}`}><Icon size={18}/></div><span className="icon-button tiny-more" aria-hidden="true"><MoreHorizontal size={17}/></span></div>
                <div className="metric-value">{metric.value}</div><div className="metric-label">{metric.label}</div>
                <div className={`metric-change ${metric.tone}`}>{metric.tone === "warning" ? <AlertTriangle size={13}/> : <ArrowUpRight size={14}/>}<span>{metric.change}</span><span className="change-period">{metric.tone === "warning" ? "" : "vs last period"}</span></div>
                <div className="metric-glow"/>
              </motion.article>;
            })}
          </section>

          <section className={`dashboard-grid ${!showHomeDashboard ? "portal-hidden" : ""}`}>
            <article className="glass-panel chart-card">
              <div className="section-head"><div><div className="section-kicker">PERFORMANCE PULSE</div><h2>Field activity overview</h2><p>Verified visits across your organisation</p></div><span className="select-period">Last 7 days</span></div>
              <div className="chart-legend"><span><i className="legend-dot cyan"/> Verified visits</span><span><i className="legend-dot violet"/> Daily target</span></div>
              <div className="chart-area"><ResponsiveContainer width="100%" height="100%"><AreaChart data={trend} margin={{top:12,right:8,left:-20,bottom:0}}>
                <defs><linearGradient id="visitsFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#49d8e8" stopOpacity={.25}/><stop offset="95%" stopColor="#49d8e8" stopOpacity={0}/></linearGradient></defs>
                <CartesianGrid stroke="#ffffff" strokeOpacity={.055} vertical={false}/><XAxis dataKey="day" axisLine={false} tickLine={false} tick={{fill:"#78879d",fontSize:11}} dy={10}/><YAxis axisLine={false} tickLine={false} tick={{fill:"#78879d",fontSize:11}}/><Tooltip contentStyle={{background:"#111b2b",border:"1px solid #2a3a50",borderRadius:12,color:"#fff"}}/>
                <Area type="monotone" dataKey="visits" stroke="#49d8e8" strokeWidth={2.5} fill="url(#visitsFill)" activeDot={{r:5,fill:"#49d8e8",stroke:"#0c1422",strokeWidth:3}}/>
              </AreaChart></ResponsiveContainer></div>
              <div className="chart-footer"><span><i className="legend-dot cyan"/> Total visits <strong>{dashboardSummary?.totalVisits?.toLocaleString("en-IN") ?? "—"}</strong></span><span className="chart-insight">{dashboardSummary ? <><ArrowUpRight size={14}/> {dashboardSummary.changePercent}% above previous week</> : "No comparison data"}</span></div>
            </article>

            <article className="glass-panel health-card">
              <div className="section-head"><div><div className="section-kicker">OPERATIONAL HEALTH</div><h2>Team pulse</h2><p>Live workforce snapshot</p></div><span className="icon-button" aria-hidden="true"><MoreHorizontal size={18}/></span></div>
              <div className="health-score"><div className="score-ring" style={{background:"conic-gradient(#59d9df 0 "+pulseScore+"%,#24364b "+pulseScore+"% 100%)"}}><div><strong>{teamPulse?pulseScore.toFixed(1):"—"}</strong><span>HEALTH SCORE</span></div></div><div className="score-copy"><strong>{teamPulse?.statusLabel ?? "Awaiting health data"}</strong><span>{teamPulse?.description ?? "Operational health metrics will appear when the dashboard API is connected."}</span></div></div>
              <div className="health-list">
                <div><span><i className="health-dot dot-green"/> On duty</span><strong>{teamPulse?.onDuty.toLocaleString("en-IN") ?? "—"} <small>/ {teamPulse?.totalEmployees.toLocaleString("en-IN") ?? "—"}</small></strong></div>
                <div><span><i className="health-dot dot-cyan"/> On approved break</span><strong>{teamPulse?.approvedBreaks.toLocaleString("en-IN") ?? "—"}</strong></div>
                <div><span><i className="health-dot dot-amber"/> Awaiting check-in</span><strong>{teamPulse?.awaitingCheckIn.toLocaleString("en-IN") ?? "—"}</strong></div>
              </div>
              <button className="text-link" onClick={() => setActive("Live operations")}>View live operations <ChevronRight size={15}/></button>
            </article>
          </section>

          <section className={`lower-grid ${!showHomeDashboard ? "portal-hidden" : ""}`}>
            <article className="glass-panel activity-card">
              <div className="section-head"><div><div className="section-kicker">LIVE FEED</div><h2>Recent activity</h2><p>Latest events from across your teams</p></div><button className="text-link" onClick={() => setActive("Activity log")}>View activity <ChevronRight size={14}/></button></div>
              <div className="activity-table">
                {activity.map((item,index)=><div className="activity-row" key={item.name}>
                  <div className={`activity-avatar avatar-${index}`}>{item.initials}</div><div className="activity-main"><strong>{item.name}</strong><span>{item.action}</span><small>{item.detail}</small></div><div className="activity-meta"><span className={`status-pill status-${index}`}>{item.status}</span><small>{item.time}</small></div>
                </div>)}
              </div>
            </article>
            <article className="glass-panel attention-card">
              <div className="section-head"><div><div className="section-kicker">PRIORITY QUEUE</div><h2>Needs attention</h2><p>Items that may need your review</p></div><span className="attention-count">{attention?.count ?? "—"}</span></div>
              {attention?.items.length ? attention.items.map((item)=>{const Icon=item.kind==="risk"?ShieldCheck:item.kind==="attendance"?Clock3:Wallet;return <div className="attention-item" key={item.title}><div className={`attention-icon ${item.kind==="risk"?"attention-red":item.kind==="attendance"?"attention-amber":"attention-violet"}`}><Icon size={17}/></div><div><strong>{item.title}</strong><span>{item.description}</span></div><ChevronRight size={16}/></div>;}) : <div className="attention-empty">No priority items are currently available.</div>}
              <button className="attention-button" onClick={() => setActive("Risk & investigations")}>Open review centre <ArrowUpRight size={15}/></button>
            </article>
          </section>
          <footer className={`footer ${!showHomeDashboard ? "portal-hidden" : ""}`}><span>© 2026 AurqythGuard. Built for trusted field operations.</span><span><i className="pulse-dot"/> All systems operational <span className="footer-separator">·</span> <button onClick={() => setActive("Help & support")}>Need help?</button></span></footer>
        </div>
      </main>
    </div>
  );
}


function App() {
  const [session,setSession]=useState<ValidatedSession|null>(null);
  const [checking,setChecking]=useState(true);
  useEffect(()=>{
    let active=true;
    getCurrentSession().then(value=>{if(active)setSession(value);}).catch(()=>{if(active)setSession(null);}).finally(()=>{if(active)setChecking(false);});
    return ()=>{active=false;};
  },[]);
  const handleLogout=async()=>{try{await signOut();}catch{/* Session may already be expired. */}finally{setSession(null);}};
  if(checking)return <><div className="auth-loading"><div className="brand-mark"><Shield size={20}/></div><span>Securing your workspace…</span></div><PwaUpdatePrompt/></>;
  if(!session)return <><LoginPage onSuccess={setSession}/><PwaUpdatePrompt/></>;
  return <><DashboardApp session={session} onLogout={handleLogout}/><PwaUpdatePrompt/></>;
}

export default App;