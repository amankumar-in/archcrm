import { createBrowserRouter, Navigate, Outlet, RouterProvider, useLocation } from 'react-router';
import { Loading } from './components/common';
import { AcceptInvite } from './pages/auth/AcceptInvite';
import { CreateWorkspace } from './pages/auth/CreateWorkspace';
import { SignIn } from './pages/auth/SignIn';
import { SignUp } from './pages/auth/SignUp';
import { ForgotPassword, ResetPassword } from './pages/auth/PasswordReset';
import { DealDetail, DealForm } from './pages/deals/DealDetail';
import { PipelineBoard } from './pages/deals/PipelineBoard';
import { Home } from './pages/Home';
import { lazy, Suspense } from 'react';

const ProjectsList = lazy(() => import('./pages/projects/ProjectsPages').then((m) => ({ default: m.ProjectsList })));
const ProjectForm = lazy(() => import('./pages/projects/ProjectsPages').then((m) => ({ default: m.ProjectForm })));
const ProjectDetailPage = lazy(() => import('./pages/projects/ProjectsPages').then((m) => ({ default: m.ProjectDetailPage })));
const PurchaseList = lazy(() => import('./pages/purchase/PurchasePages').then((m) => ({ default: m.PurchaseList })));
const PurchaseDetail = lazy(() => import('./pages/purchase/PurchasePages').then((m) => ({ default: m.PurchaseDetail })));
const PurchasePrint = lazy(() => import('./pages/purchase/PurchasePages').then((m) => ({ default: m.PurchasePrint })));
const TaskBoardPage = lazy(() => import('./pages/tasks/TaskBoard').then((m) => ({ default: m.TaskBoardPage })));
const withSuspense = (el: React.ReactNode) => <Suspense fallback={<Loading />}>{el}</Suspense>;
import { CalendarPage } from './pages/calendar/CalendarPage';
import { DocumentDetailPage, DocumentsPage } from './pages/documents/DocumentsPages';
import { SharedDocument } from './pages/documents/SharedDocument';
import { ItemLibrary } from './pages/quotations/ItemLibrary';
import { QuotationEditor } from './pages/quotations/QuotationEditor';
import { QuotationPrint, SharedQuotation } from './pages/quotations/QuotationPrint';
import { QuotationsList } from './pages/quotations/QuotationsList';
import { ContactDetail, ContactFormPage, ContactsList } from './pages/contacts/ContactsPages';
import { VisitDetail } from './pages/visits/VisitDetail';
import { VisitForm } from './pages/visits/VisitForm';
import { VisitsList } from './pages/visits/VisitsList';
import { LeadDetail } from './pages/leads/LeadDetail';
import { LeadFormPage } from './pages/leads/LeadForm';
import { LeadsList } from './pages/leads/LeadsList';
import { ModulePage } from './pages/ModulePage';
import { NotFound } from './pages/NotFound';
import { FirmSettings } from './pages/settings/FirmSettings';
import { ProfileSettings } from './pages/settings/ProfileSettings';
import { RoleEditor } from './pages/settings/RoleEditor';
import { RolesSettings } from './pages/settings/RolesSettings';
import { SettingsHome } from './pages/settings/SettingsHome';
import { UsersSettings } from './pages/settings/UsersSettings';
import { useSession } from './session/SessionProvider';
import { AboutPage } from './site/AboutPage';
import { ContactPage } from './site/ContactPage';
import { DemoPage } from './site/DemoPage';
import { PrivacyPage, TermsPage } from './site/LegalPages';
import { FeaturesPage } from './site/FeaturesPage';
import { HomePage } from './site/HomePage';
import { PricingPage } from './site/PricingPage';
import { SiteLayout } from './site/SiteLayout';
import { AppShell } from './shell/AppShell';
import { allNavItems } from './shell/nav';
import { ErrorNotice } from './components/common';

const LeadSources = lazy(() => import('./pages/settings/LeadSources').then((m) => ({ default: m.LeadSources })));
const LeadSourceDetailPage = lazy(() => import('./pages/settings/LeadSourceDetail').then((m) => ({ default: m.LeadSourceDetailPage })));
const LeadAssignment = lazy(() => import('./pages/settings/LeadAssignment').then((m) => ({ default: m.LeadAssignment })));
const HostedForm = lazy(() => import('./pages/capture/HostedForm').then((m) => ({ default: m.HostedForm })));

/** Only for signed-in members of a firm. */
const builtModules = new Set(['leads', 'pipeline', 'site-visits', 'tasks', 'contacts', 'quotations', 'calendar', 'documents', 'projects', 'purchase']);

/** Links from before the app moved under /app (shared links, bookmarks, old installs). */
function LegacyRedirect() {
  const { pathname, search } = useLocation();
  return <Navigate to={`/app${pathname}${search}`} replace />;
}
const legacyPrefixes = ['leads', 'settings', 'pipeline', 'contacts', 'site-visits', 'quotations', 'projects', 'tasks', 'calendar', 'documents', 'purchase', 'invoices', 'reports'];

function RequireMember() {
  const { status } = useSession();
  const location = useLocation();
  if (status === 'loading') return <Loading />;
  if (status === 'signed-out') {
    const next = location.pathname === '/app' ? '' : `?next=${encodeURIComponent(location.pathname)}`;
    return <Navigate to={`/login${next}`} replace />;
  }
  if (status === 'no-workspace') return <Navigate to="/setup" replace />;
  if (status === 'error') return <ErrorNotice error={new Error('Could not load your account. Refresh the page to try again.')} />;
  return <Outlet />;
}

/** Only for signed-out visitors (log in, sign up). */
function RequireGuest() {
  const { status } = useSession();
  if (status === 'loading') return <Loading />;
  if (status === 'ready') return <Navigate to="/app" replace />;
  if (status === 'no-workspace') return <Navigate to="/setup" replace />;
  return <Outlet />;
}

function RequireNoWorkspace() {
  const { status } = useSession();
  if (status === 'loading') return <Loading />;
  if (status === 'signed-out') return <Navigate to="/login" replace />;
  if (status === 'ready') return <Navigate to="/app" replace />;
  return <Outlet />;
}

function RequirePermission({ permission, children }: { permission?: string; children: React.ReactNode }) {
  const { can } = useSession();
  if (permission && !can(permission)) return <Navigate to="/app" replace />;
  return <>{children}</>;
}

const router = createBrowserRouter([
  {
    element: <SiteLayout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/features', element: <FeaturesPage /> },
      { path: '/pricing', element: <PricingPage /> },
      { path: '/demo', element: <DemoPage /> },
      { path: '/about', element: <AboutPage /> },
      { path: '/contact', element: <ContactPage /> },
      { path: '/privacy', element: <PrivacyPage /> },
      { path: '/terms', element: <TermsPage /> },
      ...legacyPrefixes.flatMap((p) => [
        { path: `/${p}`, element: <LegacyRedirect /> },
        { path: `/${p}/*`, element: <LegacyRedirect /> },
      ]),
      { path: '*', element: <div className="site-container site-section"><NotFound /></div> },
    ],
  },
  {
    element: <RequireGuest />,
    children: [
      { path: '/login', element: <SignIn /> },
      { path: '/signup', element: <SignUp /> },
      { path: '/forgot-password', element: <ForgotPassword /> },
      { path: '/reset-password', element: <ResetPassword /> },
    ],
  },
  { element: <RequireNoWorkspace />, children: [{ path: '/setup', element: <CreateWorkspace /> }] },
  { path: '/invite/:token', element: <AcceptInvite /> },
  { path: '/q/:token', element: <SharedQuotation /> },
  { path: '/d/:token', element: <SharedDocument /> },
  { path: '/f/:token', element: withSuspense(<HostedForm />) },
  {
    element: <RequireMember />,
    children: [
      { path: '/app/purchase/:id/print', element: <RequirePermission permission="purchase.view">{withSuspense(<PurchasePrint />)}</RequirePermission> },
      { path: '/app/quotations/:id/print', element: <RequirePermission permission="quotations.view"><QuotationPrint /></RequirePermission> },
      {
        path: '/app',
        element: <AppShell />,
        children: [
          { index: true, element: <Home /> },
          { path: '/app/leads', element: <RequirePermission permission="leads.view"><LeadsList /></RequirePermission> },
          { path: '/app/leads/new', element: <RequirePermission permission="leads.create"><LeadFormPage /></RequirePermission> },
          { path: '/app/leads/:id', element: <RequirePermission permission="leads.view"><LeadDetail /></RequirePermission> },
          { path: '/app/pipeline', element: <RequirePermission permission="deals.view"><PipelineBoard /></RequirePermission> },
          { path: '/app/pipeline/new', element: <RequirePermission permission="deals.create"><DealForm /></RequirePermission> },
          { path: '/app/pipeline/:id', element: <RequirePermission permission="deals.view"><DealDetail /></RequirePermission> },
          { path: '/app/site-visits', element: <RequirePermission permission="site_visits.view"><VisitsList /></RequirePermission> },
          { path: '/app/site-visits/new', element: <RequirePermission permission="site_visits.create"><VisitForm /></RequirePermission> },
          { path: '/app/site-visits/:id', element: <RequirePermission permission="site_visits.view"><VisitDetail /></RequirePermission> },
          { path: '/app/projects', element: <RequirePermission permission="projects.view">{withSuspense(<ProjectsList />)}</RequirePermission> },
          { path: '/app/projects/new', element: <RequirePermission permission="projects.create">{withSuspense(<ProjectForm />)}</RequirePermission> },
          { path: '/app/projects/:id', element: <RequirePermission permission="projects.view">{withSuspense(<ProjectDetailPage />)}</RequirePermission> },
          { path: '/app/projects/:id/edit', element: <RequirePermission permission="projects.edit">{withSuspense(<ProjectForm />)}</RequirePermission> },
          { path: '/app/purchase', element: <RequirePermission permission="purchase.view">{withSuspense(<PurchaseList />)}</RequirePermission> },
          { path: '/app/purchase/:id', element: <RequirePermission permission="purchase.view">{withSuspense(<PurchaseDetail />)}</RequirePermission> },
          { path: '/app/documents', element: <RequirePermission permission="documents.view"><DocumentsPage /></RequirePermission> },
          { path: '/app/documents/:id', element: <RequirePermission permission="documents.view"><DocumentDetailPage /></RequirePermission> },
          { path: '/app/calendar', element: <RequirePermission permission="calendar.view"><CalendarPage /></RequirePermission> },
          { path: '/app/quotations', element: <RequirePermission permission="quotations.view"><QuotationsList /></RequirePermission> },
          { path: '/app/quotations/items', element: <RequirePermission permission="quotations.view"><ItemLibrary /></RequirePermission> },
          { path: '/app/quotations/:id', element: <RequirePermission permission="quotations.view"><QuotationEditor /></RequirePermission> },
          { path: '/app/contacts', element: <RequirePermission permission="contacts.view"><ContactsList /></RequirePermission> },
          { path: '/app/contacts/new', element: <RequirePermission permission="contacts.create"><ContactFormPage /></RequirePermission> },
          { path: '/app/contacts/:id', element: <RequirePermission permission="contacts.view"><ContactDetail /></RequirePermission> },
          { path: '/app/contacts/:id/edit', element: <RequirePermission permission="contacts.edit"><ContactFormPage /></RequirePermission> },
          { path: '/app/tasks', element: <RequirePermission permission="tasks.view">{withSuspense(<TaskBoardPage />)}</RequirePermission> },
          { path: '/app/leads/:id/edit', element: <RequirePermission permission="leads.edit"><LeadFormPage /></RequirePermission> },
          ...allNavItems
            .filter((item) => item.path !== '/app' && !builtModules.has(item.key))
            .map((item) => ({
              path: item.path,
              element: (
                <RequirePermission permission={item.permission}>
                  <ModulePage item={item} />
                </RequirePermission>
              ),
            })),
          { path: '/app/settings', element: <SettingsHome /> },
          { path: '/app/settings/firm', element: <FirmSettings /> },
          { path: '/app/settings/users', element: <UsersSettings /> },
          { path: '/app/settings/roles', element: <RolesSettings /> },
          { path: '/app/settings/roles/:id', element: <RoleEditor /> },
          { path: '/app/settings/profile', element: <ProfileSettings /> },
          { path: '/app/settings/lead-sources', element: <RequirePermission permission="settings.workspace">{withSuspense(<LeadSources />)}</RequirePermission> },
          { path: '/app/settings/lead-sources/:id', element: <RequirePermission permission="settings.workspace">{withSuspense(<LeadSourceDetailPage />)}</RequirePermission> },
          { path: '/app/settings/lead-assignment', element: <RequirePermission permission="settings.workspace">{withSuspense(<LeadAssignment />)}</RequirePermission> },
          { path: '*', element: <NotFound /> },
        ],
      },
    ],
  },
]);

export function App() {
  return <RouterProvider router={router} />;
}
