import { FirstVisit } from './components/FirstVisit';
import { ExampleProjectPage, GuidesPage, SolutionsPage } from './site/MorePages';
import { TwoFactorSignIn } from './pages/auth/TwoFactor';
import { useEffect, useState } from 'react';
import { labels } from './labels';
import { createBrowserRouter, Navigate, Outlet, RouterProvider, useLocation, useParams, useRouteError, useSearchParams } from 'react-router';
import { Loading } from './components/common';
import { lazy, Suspense } from 'react';

const HelpPage = lazy(() => import('./pages/help/HelpPage').then((m) => ({ default: m.HelpPage })));
const MorePage = lazy(() => import('./shell/MorePage').then((m) => ({ default: m.MorePage })));
const AutomationApprovalPage = lazy(() => import('./pages/tasks/AutomationApproval').then((m) => ({ default: m.AutomationApprovalPage })));
const ProjectsList = lazy(() => import('./pages/projects/ProjectsPages').then((m) => ({ default: m.ProjectsList })));
const ProjectForm = lazy(() => import('./pages/projects/ProjectsPages').then((m) => ({ default: m.ProjectForm })));
const ProjectDetailPage = lazy(() => import('./pages/projects/ProjectsPages').then((m) => ({ default: m.ProjectDetailPage })));
const InvoiceList = lazy(() => import('./pages/invoices/InvoicePages').then((m) => ({ default: m.InvoiceList })));
const PaymentsReceived = lazy(() => import('./pages/invoices/InvoiceMore').then((m) => ({ default: m.PaymentsReceived })));
const AdvancePage = lazy(() => import('./pages/invoices/InvoiceMore').then((m) => ({ default: m.AdvancePage })));
const ReceiptPage = lazy(() => import('./pages/invoices/ReceiptPages').then((m) => ({ default: m.ReceiptPage })));
const ReceiptPrint = lazy(() => import('./pages/invoices/ReceiptPages').then((m) => ({ default: m.ReceiptPrint })));
const PaymentsMade = lazy(() => import('./pages/purchase/PaymentsMade').then((m) => ({ default: m.PaymentsMade })));
const PaymentMadePage = lazy(() => import('./pages/purchase/PaymentsMade').then((m) => ({ default: m.PaymentMadePage })));
const PaymentMadePrint = lazy(() => import('./pages/purchase/PaymentsMade').then((m) => ({ default: m.PaymentMadePrint })));
const AdvanceReceipt = lazy(() => import('./pages/invoices/InvoiceMore').then((m) => ({ default: m.AdvanceReceipt })));
const RecurringList = lazy(() => import('./pages/invoices/InvoiceMore').then((m) => ({ default: m.RecurringList })));
const RecurringPage = lazy(() => import('./pages/invoices/InvoiceMore').then((m) => ({ default: m.RecurringPage })));
const RecurringEditorPage = lazy(() => import('./pages/invoices/InvoiceMore').then((m) => ({ default: m.RecurringEditorPage })));
const PortalSettings = lazy(() => import('./pages/settings/PortalSettings').then((m) => ({ default: m.PortalSettings })));
const ClientPortal = lazy(() => import('./pages/portal/PortalPage').then((m) => ({ default: m.PortalPage })));
const InvoiceAgeing = lazy(() => import('./pages/invoices/InvoicePages').then((m) => ({ default: m.InvoiceAgeing })));
const InvoicePage = lazy(() => import('./pages/invoices/InvoicePages').then((m) => ({ default: m.InvoicePage })));
const InvoicePrint = lazy(() => import('./pages/invoices/InvoicePrint').then((m) => ({ default: m.InvoicePrint })));
const SharedInvoice = lazy(() => import('./pages/invoices/InvoicePrint').then((m) => ({ default: m.SharedInvoice })));
const ReportsPage = lazy(() => import('./pages/reports/ReportsPage').then((m) => ({ default: m.ReportsPage })));
const PurchaseList = lazy(() => import('./pages/purchase/PurchasePages').then((m) => ({ default: m.PurchaseList })));
const PurchaseDetail = lazy(() => import('./pages/purchase/PurchasePages').then((m) => ({ default: m.PurchaseDetail })));
const SharedPurchase = lazy(() => import('./pages/purchase/PurchasePages').then((m) => ({ default: m.SharedPurchase })));
const BillsList = lazy(() => import('./pages/purchase/BillPages').then((m) => ({ default: m.BillsList })));
const CommissionsList = lazy(() => import('./pages/purchase/Commissions').then((m) => ({ default: m.CommissionsList })));
const PayablesAgeing = lazy(() => import('./pages/purchase/BillPages').then((m) => ({ default: m.PayablesAgeing })));
const BillPage = lazy(() => import('./pages/purchase/BillPages').then((m) => ({ default: m.BillPage })));
const BillFormPage = lazy(() => import('./pages/purchase/BillPages').then((m) => ({ default: m.BillFormPage })));
const VendorsList = lazy(() => import('./pages/purchase/VendorPages').then((m) => ({ default: m.VendorsList })));
const VendorPage = lazy(() => import('./pages/purchase/VendorPages').then((m) => ({ default: m.VendorPage })));
const CreditsList = lazy(() => import('./pages/purchase/VendorPages').then((m) => ({ default: m.CreditsList })));
const ExpensesList = lazy(() => import('./pages/purchase/ExpensePages').then((m) => ({ default: m.ExpensesList })));
const PurchasePrint = lazy(() => import('./pages/purchase/PurchasePages').then((m) => ({ default: m.PurchasePrint })));
const ContractTemplatesSettings = lazy(() => import('./pages/documents/Contracts').then((m) => ({ default: m.ContractTemplatesSettings })));
const StockPage = lazy(() => import('./pages/purchase/StockPage').then((m) => ({ default: m.StockPage })));
const RatesPage = lazy(() => import('./pages/purchase/RatesPage').then((m) => ({ default: m.RatesPage })));
const CertificatePage = lazy(() => import('./pages/documents/Certificate').then((m) => ({ default: m.CertificatePage })));
const CampaignsPage = lazy(() => import('./pages/campaigns/CampaignsPage').then((m) => ({ default: m.CampaignsPage })));
const CampaignEditor = lazy(() => import('./pages/campaigns/CampaignEditor').then((m) => ({ default: m.CampaignEditor })));
const CampaignPage = lazy(() => import('./pages/campaigns/CampaignPage').then((m) => ({ default: m.CampaignPage })));
const InboxPage = lazy(() => import('./pages/inbox/InboxPage').then((m) => ({ default: m.InboxPage })));
const TaskBoardPage = lazy(() => import('./pages/tasks/TaskBoard').then((m) => ({ default: m.TaskBoardRoute })));
const withSuspense = (el: React.ReactNode) => <Suspense fallback={<Loading />}>{el}</Suspense>;
import { NotFound } from './pages/NotFound';
import { SiteNotFound } from './site/SiteNotFound';
import { useSession } from './session/SessionProvider';
import { ContactPage } from './site/ContactPage';
import { DemoPage } from './site/DemoPage';
import { PrivacyPage, TermsPage } from './site/LegalPages';
import { FeaturesPage } from './site/FeaturesPage';
import { HomePage } from './site/HomePage';
import { PricingPage } from './site/PricingPage';
import { SiteLayout } from './site/SiteLayout';
import { allNavItems } from './shell/nav';
import { ErrorNotice } from './components/common';

// The app's screens load on demand, so the public website does not download the whole app.
const AcceptInvite = lazy(() => import('./pages/auth/AcceptInvite').then((m) => ({ default: m.AcceptInvite })));
const CreateWorkspace = lazy(() => import('./pages/auth/CreateWorkspace').then((m) => ({ default: m.CreateWorkspace })));
const SignIn = lazy(() => import('./pages/auth/SignIn').then((m) => ({ default: m.SignIn })));
const SignUp = lazy(() => import('./pages/auth/SignUp').then((m) => ({ default: m.SignUp })));
const ForgotPassword = lazy(() => import('./pages/auth/PasswordReset').then((m) => ({ default: m.ForgotPassword })));
const ResetPassword = lazy(() => import('./pages/auth/PasswordReset').then((m) => ({ default: m.ResetPassword })));
const Home = lazy(() => import('./pages/Home').then((m) => ({ default: m.Home })));
const CalendarPage = lazy(() => import('./pages/calendar/CalendarPage').then((m) => ({ default: m.CalendarPage })));
const DocumentDetailPage = lazy(() => import('./pages/documents/DocumentsPages').then((m) => ({ default: m.DocumentDetailPage })));
const DocumentsPage = lazy(() => import('./pages/documents/DocumentsPages').then((m) => ({ default: m.DocumentsPage })));
const SharedDesignSet = lazy(() => import('./pages/documents/SharedDesignSet').then((m) => ({ default: m.SharedDesignSet })));
const SharedDocument = lazy(() => import('./pages/documents/SharedDocument').then((m) => ({ default: m.SharedDocument })));
const QuoteCatalogue = lazy(() => import('./pages/quotations/Catalogue').then((m) => ({ default: m.Catalogue })));
const QuoteTemplateEditor = lazy(() => import('./pages/quotations/TemplateEditor').then((m) => ({ default: m.TemplateEditor })));
const QuotationEditor = lazy(() => import('./pages/quotations/QuotationEditor').then((m) => ({ default: m.QuotationEditor })));
const QuotationPrint = lazy(() => import('./pages/quotations/QuotationPrint').then((m) => ({ default: m.QuotationPrint })));
const ClientProject = lazy(() => import('./pages/projects/ClientProject').then((m) => ({ default: m.ClientProject })));
const SharedQuotation = lazy(() => import('./pages/quotations/QuotationPrint').then((m) => ({ default: m.SharedQuotation })));
const QuotationsList = lazy(() => import('./pages/quotations/QuotationsList').then((m) => ({ default: m.QuotationsList })));
const NewQuotation = lazy(() => import('./pages/quotations/QuotationsList').then((m) => ({ default: m.NewQuotation })));
const ContactDetail = lazy(() => import('./pages/contacts/ContactRecord').then((m) => ({ default: m.ContactRecord })));
const ContactDuplicates = lazy(() => import('./pages/contacts/Duplicates').then((m) => ({ default: m.ContactDuplicates })));
const AutomationsList = lazy(() => import('./pages/settings/Automations').then((m) => ({ default: m.AutomationsList })));
const AutomationBuilder = lazy(() => import('./pages/settings/Automations').then((m) => ({ default: m.AutomationBuilder })));
const AuditLog = lazy(() => import('./pages/settings/AuditLog').then((m) => ({ default: m.AuditLog })));
const DataPrivacy = lazy(() => import('./pages/settings/AuditLog').then((m) => ({ default: m.DataPrivacy })));
const BillingSettings = lazy(() => import('./pages/settings/BillingSettings').then((m) => ({ default: m.BillingSettings })));
const SetupTemplates = lazy(() => import('./pages/settings/SetupTemplates').then((m) => ({ default: m.SetupTemplates })));
const DeveloperSettings = lazy(() => import('./pages/settings/DeveloperSettings').then((m) => ({ default: m.DeveloperSettings })));
const WhatsAppSettings = lazy(() => import('./pages/settings/WhatsAppSettings').then((m) => ({ default: m.WhatsAppSettings })));
const AdConversions = lazy(() => import('./pages/settings/AdConversions').then((m) => ({ default: m.AdConversions })));
const SequencesSettings = lazy(() => import('./pages/settings/SequencesSettings').then((m) => ({ default: m.SequencesSettings })));
const MessageTemplatesSettings = lazy(() => import('./pages/settings/MessageTemplates').then((m) => ({ default: m.MessageTemplatesSettings })));
const ChecklistsSettings = lazy(() => import('./pages/settings/ChecklistsSettings').then((m) => ({ default: m.ChecklistsSettings })));
const ValidationRules = lazy(() => import('./pages/settings/ValidationRules').then((m) => ({ default: m.ValidationRules })));
const FieldsSettings = lazy(() => import('./pages/settings/FieldsSettings').then((m) => ({ default: m.FieldsSettings })));
const PipelinesSettings = lazy(() => import('./pages/settings/PipelinesSettings').then((m) => ({ default: m.PipelinesSettings })));
const CloseReasons = lazy(() => import('./pages/settings/CloseReasons').then((m) => ({ default: m.CloseReasons })));
const LostReport = lazy(() => import('./pages/reports/LostReport').then((m) => ({ default: m.LostReport })));
const TaskTagsSettings = lazy(() => import('./pages/settings/TaskTagsSettings').then((m) => ({ default: m.TaskTagsSettings })));
const BriefPage = lazy(() => import('./pages/brief/BriefPage').then((m) => ({ default: m.BriefPage })));
const QuestionnaireSettings = lazy(() => import('./pages/settings/QuestionnaireSettings').then((m) => ({ default: m.QuestionnaireSettings })));
const ContactTagsSettings = lazy(() => import('./pages/settings/ContactTagsSettings').then((m) => ({ default: m.ContactTagsSettings })));
const ContactsList = lazy(() => import('./pages/contacts/ContactsPages').then((m) => ({ default: m.ContactsList })));
const VisitDetail = lazy(() => import('./pages/visits/VisitDetail').then((m) => ({ default: m.VisitDetail })));
const VisitsList = lazy(() => import('./pages/visits/VisitsList').then((m) => ({ default: m.VisitsList })));
const LeadDetail = lazy(() => import('./pages/leads/LeadDetail').then((m) => ({ default: m.LeadDetail })));
const PipelineLead = lazy(() => import('./pages/leads/LeadDetail').then((m) => ({ default: m.PipelineLead })));
const LeadFormPage = lazy(() => import('./pages/leads/LeadForm').then((m) => ({ default: m.LeadFormPage })));
const LeadsList = lazy(() => import('./pages/leads/LeadsList').then((m) => ({ default: m.LeadsList })));
const ModulePage = lazy(() => import('./pages/ModulePage').then((m) => ({ default: m.ModulePage })));
const FirmSettings = lazy(() => import('./pages/settings/FirmSettings').then((m) => ({ default: m.FirmSettings })));
const MoneySettings = lazy(() => import('./pages/settings/MoneySettings').then((m) => ({ default: m.MoneySettings })));
const NotificationSettings = lazy(() => import('./pages/settings/NotificationSettings').then((m) => ({ default: m.NotificationSettings })));
const ProfileSettings = lazy(() => import('./pages/settings/ProfileSettings').then((m) => ({ default: m.ProfileSettings })));
const RoleEditor = lazy(() => import('./pages/settings/RoleEditor').then((m) => ({ default: m.RoleEditor })));
const RolesSettings = lazy(() => import('./pages/settings/RolesSettings').then((m) => ({ default: m.RolesSettings })));
import { SupportStrip, WithSupportStrip } from './shell/SupportBar';
import { SupportPage } from './pages/auth/SupportPage';
import { SettingsLayout } from './shell/SettingsLayout';
const SettingsHome = lazy(() => import('./pages/settings/SettingsHome').then((m) => ({ default: m.SettingsHome })));
const BranchesSettings = lazy(() => import('./pages/settings/BranchesSettings').then((m) => ({ default: m.BranchesSettings })));
const UsersSettings = lazy(() => import('./pages/settings/UsersSettings').then((m) => ({ default: m.UsersSettings })));
const AppShell = lazy(() => import('./shell/AppShell').then((m) => ({ default: m.AppShell })));
const LeadSources = lazy(() => import('./pages/settings/LeadSources').then((m) => ({ default: m.LeadSources })));
const LeadSourceDetailPage = lazy(() => import('./pages/settings/LeadSourceDetail').then((m) => ({ default: m.LeadSourceDetailPage })));
const LeadAssignment = lazy(() => import('./pages/settings/LeadAssignment').then((m) => ({ default: m.LeadAssignment })));
const BookingPage = lazy(() => import('./pages/booking/BookingPage').then((m) => ({ default: m.BookingPage })));
const SnagFixPage = lazy(() => import('./pages/snags/SnagFixPage').then((m) => ({ default: m.SnagFixPage })));
const LayoutsSettings = lazy(() => import('./pages/settings/LayoutsSettings').then((m) => ({ default: m.LayoutsSettings })));
const CustomObjectsSettings = lazy(() => import('./pages/custom/CustomObjectsSettings').then((m) => ({ default: m.CustomObjectsSettings })));
const CustomRecordsList = lazy(() => import('./pages/custom/CustomRecords').then((m) => ({ default: m.CustomRecordsList })));
const CustomRecordPage = lazy(() => import('./pages/custom/CustomRecords').then((m) => ({ default: m.CustomRecordPage })));
const RfiAnswerPage = lazy(() => import('./pages/rfi/RfiAnswerPage').then((m) => ({ default: m.RfiAnswerPage })));
const MapPage = lazy(() => import('./pages/map/MapPage').then((m) => ({ default: m.MapPage })));
const DayRoute = lazy(() => import('./pages/visits/DayRoute').then((m) => ({ default: m.DayRoute })));
const HostedForm = lazy(() => import('./pages/capture/HostedForm').then((m) => ({ default: m.HostedForm })));

/** Only for signed-in members of a firm. */
/** Older links to a contact's edit page open the contact with its edit window. */
function ContactEditLink() {
  const { id } = useParams();
  return <Navigate to={`/app/contacts/${id}?edit=1`} replace />;
}

const builtModules = new Set(['leads', 'pipeline', 'site-visits', 'tasks', 'contacts', 'quotations', 'calendar', 'documents', 'projects', 'purchase', 'reports', 'invoices']);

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
  if (status === 'error') return <><SupportStrip /><ErrorNotice error={new Error('Could not load your account. Refresh the page to try again.')} /></>;
  // Paused by ArchCRM (platform admin): say so plainly instead of a broken app.
  if (status === 'suspended') return <><SupportStrip /><ErrorNotice error={new Error(labels.platform.suspended)} /></>;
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
    errorElement: <RouteError />,
    children: [
  {
    element: <SiteLayout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/features', element: <FeaturesPage /> },
      { path: '/pricing', element: <PricingPage /> },
      { path: '/demo', element: <DemoPage /> },
      { path: '/solutions', element: <SolutionsPage /> },
      { path: '/example-project', element: <ExampleProjectPage /> },
      { path: '/guides', element: <GuidesPage /> },
      { path: '/contact', element: <ContactPage /> },
      { path: '/privacy', element: <PrivacyPage /> },
      { path: '/terms', element: <TermsPage /> },
      ...legacyPrefixes.flatMap((p) => [
        { path: `/${p}`, element: <LegacyRedirect /> },
        { path: `/${p}/*`, element: <LegacyRedirect /> },
      ]),
      { path: '*', element: <SiteNotFound /> },
    ],
  },
  {
    element: <RequireGuest />,
    children: [
      { path: '/login', element: <SignIn /> },
      { path: '/login/2fa', element: <TwoFactorSignIn /> },
      { path: '/signup', element: <SignUp /> },
      { path: '/forgot-password', element: <ForgotPassword /> },
      { path: '/reset-password', element: <ResetPassword /> },
    ],
  },
  { element: <RequireNoWorkspace />, children: [{ path: '/setup', element: <CreateWorkspace /> }] },
  { path: '/help', element: withSuspense(<HelpPage />) },
  { path: '/help/:key', element: withSuspense(<HelpPage />) },
  { path: '/invite/:token', element: <AcceptInvite /> },
  { path: '/q/:token', element: <SharedQuotation /> },
  { path: '/p/:token', element: <ClientProject /> },
  { path: '/po/:token', element: <SharedPurchase /> },
  { path: '/inv/:token', element: withSuspense(<SharedInvoice />) },
  { path: '/portal/:token', element: withSuspense(<ClientPortal />) },
  { path: '/d/:token', element: <SharedDocument /> },
  { path: '/ds/:token', element: withSuspense(<SharedDesignSet />) },
  { path: '/f/brief/:token', element: withSuspense(<BriefPage />) },
  { path: '/f/:token', element: withSuspense(<HostedForm />) },
  { path: '/book/:token', element: withSuspense(<BookingPage />) },
  { path: '/rfi/:token', element: withSuspense(<RfiAnswerPage />) },
  { path: '/snags/:token', element: withSuspense(<SnagFixPage />) },
  { path: '/app/support', element: <SupportPage /> },
  {
    element: <RequireMember />,
    children: [
      {
        element: <WithSupportStrip />,
        children: [
          { path: '/app/invoices/:id/print', element: <RequirePermission permission="invoices.view">{withSuspense(<InvoicePrint />)}</RequirePermission> },
          { path: '/app/invoices/payments/:src/:id/print', element: <RequirePermission permission="invoices.view">{withSuspense(<ReceiptPrint />)}</RequirePermission> },
          { path: '/app/purchase/payments/:id/print', element: <RequirePermission permission="costs.view">{withSuspense(<PaymentMadePrint />)}</RequirePermission> },
          { path: '/app/invoices/advances/:id/print', element: <RequirePermission permission="invoices.view">{withSuspense(<AdvanceReceipt />)}</RequirePermission> },
          { path: '/app/purchase/:id/print', element: <RequirePermission permission="purchase.view">{withSuspense(<PurchasePrint />)}</RequirePermission> },
          { path: '/app/quotations/:id/print', element: <RequirePermission permission="quotations.view"><QuotationPrint /></RequirePermission> },
        ],
      },
      {
        path: '/app',
        element: <AppShell />,
        children: [
          { index: true, element: <Home /> },
          { path: '/app/dashboard', element: <Home /> },
          { path: '/app/leads', element: <RequireLeads><FirstVisit of="leads" title={labels.leads.title}><LeadsList /></FirstVisit></RequireLeads> },
          { path: '/app/leads/new', element: <Navigate to="/app/leads?create=1" replace /> },
          { path: '/app/leads/:id', element: <RequirePermission permission="leads.view"><LeadDetail /></RequirePermission> },
          { path: '/app/pipeline', element: <PipelineLink /> },
          { path: '/app/pipeline/new', element: <Navigate to="/app/leads?create=1" replace /> },
          { path: '/app/pipeline/:id', element: <RequirePermission permission="deals.view"><PipelineLead /></RequirePermission> },
          { path: '/app/site-visits', element: <RequirePermission permission="site_visits.view"><FirstVisit of="visits" title={labels.visits.title}><VisitsList /></FirstVisit></RequirePermission> },
          { path: '/app/map', element: withSuspense(<MapPage />) },
          { path: '/app/site-visits/route', element: <RequirePermission permission="site_visits.view">{withSuspense(<DayRoute />)}</RequirePermission> },
          { path: '/app/site-visits/new', element: <RequirePermission permission="site_visits.create"><VisitsList booking /></RequirePermission> },
          { path: '/app/site-visits/:id', element: <RequirePermission permission="site_visits.view"><VisitDetail /></RequirePermission> },
          { path: '/app/projects', element: <RequirePermission permission="projects.view">{withSuspense(<FirstVisit of="projects" title={labels.projects.title}><ProjectsList /></FirstVisit>)}</RequirePermission> },
          { path: '/app/projects/new', element: <RequirePermission permission="projects.create">{withSuspense(<ProjectForm />)}</RequirePermission> },
          { path: '/app/projects/:id', element: <RequirePermission permission="projects.view">{withSuspense(<ProjectDetailPage />)}</RequirePermission> },
          { path: '/app/projects/:id/edit', element: <RequirePermission permission="projects.edit">{withSuspense(<ProjectForm />)}</RequirePermission> },
          { path: '/app/projects/:id/:tab', element: <RequirePermission permission="projects.view">{withSuspense(<ProjectDetailPage />)}</RequirePermission> },
          { path: '/app/purchase', element: <RequirePermission permission="purchase.view">{withSuspense(<FirstVisit of="purchase" title={labels.nav.purchase}><PurchaseList /></FirstVisit>)}</RequirePermission> },
          { path: '/app/x/:key', element: withSuspense(<CustomRecordsList />) },
          { path: '/app/x/:key/:id', element: withSuspense(<CustomRecordPage />) },
          { path: '/app/purchase/stock', element: <RequirePermission permission="purchase.view">{withSuspense(<StockPage />)}</RequirePermission> },
          { path: '/app/purchase/rates', element: <RequirePermission permission="costs.view">{withSuspense(<RatesPage />)}</RequirePermission> },
          { path: '/app/purchase/commissions', element: <RequirePermission permission="costs.view">{withSuspense(<CommissionsList />)}</RequirePermission> },
          { path: '/app/purchase/ageing', element: <RequirePermission permission="costs.view">{withSuspense(<PayablesAgeing />)}</RequirePermission> },
          { path: '/app/purchase/bills', element: <RequirePermission permission="purchase.view">{withSuspense(<BillsList />)}</RequirePermission> },
          { path: '/app/purchase/new', element: <RequirePermission permission="purchase.create">{withSuspense(<PurchaseDetail />)}</RequirePermission> },
          { path: '/app/purchase/bills/new', element: <RequirePermission permission="purchase.create">{withSuspense(<BillFormPage />)}</RequirePermission> },
          { path: '/app/purchase/bills/:id/edit', element: <RequirePermission permission="purchase.edit">{withSuspense(<BillFormPage />)}</RequirePermission> },
          { path: '/app/purchase/bills/:id', element: <RequirePermission permission="purchase.view">{withSuspense(<BillPage />)}</RequirePermission> },
          { path: '/app/purchases', element: <Navigate to="/app/purchase" replace /> },
          { path: '/app/purchase/payments', element: <RequirePermission permission="costs.view">{withSuspense(<PaymentsMade />)}</RequirePermission> },
          { path: '/app/purchase/payments/:id', element: <RequirePermission permission="costs.view">{withSuspense(<PaymentMadePage />)}</RequirePermission> },
          { path: '/app/purchase/vendors', element: <RequirePermission permission="costs.view">{withSuspense(<VendorsList />)}</RequirePermission> },
          { path: '/app/purchase/vendors/:id', element: <RequirePermission permission="costs.view">{withSuspense(<VendorPage />)}</RequirePermission> },
          { path: '/app/purchase/credits', element: <RequirePermission permission="costs.view">{withSuspense(<CreditsList />)}</RequirePermission> },
          { path: '/app/purchase/expenses', element: <RequirePermission permission="purchase.view">{withSuspense(<ExpensesList />)}</RequirePermission> },
          { path: '/app/invoices', element: <RequirePermission permission="invoices.view">{withSuspense(<FirstVisit of="invoices" title={labels.invoices.title}><InvoiceList /></FirstVisit>)}</RequirePermission> },
          { path: '/app/invoices/ageing', element: <RequirePermission permission="invoices.view">{withSuspense(<InvoiceAgeing />)}</RequirePermission> },
          { path: '/app/invoices/payments', element: <RequirePermission permission="invoices.view">{withSuspense(<PaymentsReceived />)}</RequirePermission> },
          { path: '/app/invoices/payments/:src/:id', element: <RequirePermission permission="invoices.view">{withSuspense(<ReceiptPage />)}</RequirePermission> },
          { path: '/app/invoices/advances/:id', element: <RequirePermission permission="invoices.view">{withSuspense(<AdvancePage />)}</RequirePermission> },
          { path: '/app/invoices/recurring', element: <RequirePermission permission="invoices.view">{withSuspense(<RecurringList />)}</RequirePermission> },
          { path: '/app/invoices/recurring/new', element: <RequirePermission permission="invoices.create">{withSuspense(<RecurringEditorPage />)}</RequirePermission> },
          { path: '/app/invoices/recurring/:id', element: <RequirePermission permission="invoices.view">{withSuspense(<RecurringPage />)}</RequirePermission> },
          { path: '/app/invoices/recurring/:id/edit', element: <RequirePermission permission="invoices.edit">{withSuspense(<RecurringEditorPage />)}</RequirePermission> },
          { path: '/app/invoices/:id', element: <RequirePermission permission="invoices.view">{withSuspense(<InvoicePage />)}</RequirePermission> },
          { path: '/app/reports/lost', element: <RequirePermission permission="reports.view">{withSuspense(<LostReport />)}</RequirePermission> },
          { path: '/app/reports', element: <RequirePermission permission="reports.view">{withSuspense(<FirstVisit of="reports" title={labels.reports.title}><ReportsPage /></FirstVisit>)}</RequirePermission> },
          { path: '/app/purchase/:id', element: <RequirePermission permission="purchase.view">{withSuspense(<PurchaseDetail />)}</RequirePermission> },
          { path: '/app/documents', element: <RequirePermission permission="documents.view"><FirstVisit of="documents" title={labels.documents.title}><DocumentsPage /></FirstVisit></RequirePermission> },
          { path: '/app/documents/:id', element: <RequirePermission permission="documents.view"><DocumentDetailPage /></RequirePermission> },
          { path: '/app/more', element: withSuspense(<MorePage />) },
          { path: '/app/calendar', element: <RequirePermission permission="calendar.view"><CalendarPage /></RequirePermission> },
          { path: '/app/quotations', element: <RequirePermission permission="quotations.view"><FirstVisit of="quotations" title={labels.quotes.title}><QuotationsList /></FirstVisit></RequirePermission> },
          { path: '/app/quotations/new', element: <RequirePermission permission="quotations.create"><NewQuotation /></RequirePermission> },
          { path: '/app/quotations/items', element: <Navigate to="/app/quotations/catalogue" replace /> },
          { path: '/app/catalogue', element: <RequirePermission permission="quotations.view"><QuoteCatalogue /></RequirePermission> },
          // Addresses saved before the catalogue had its own place in the menu.
          { path: '/app/quotations/catalogue', element: <Navigate to="/app/catalogue" replace /> },
          { path: '/app/quotations/catalogue/templates/:id', element: <RequirePermission permission="quotations.view"><QuoteTemplateEditor /></RequirePermission> },
          { path: '/app/quotations/:id', element: <RequirePermission permission="quotations.view"><QuotationEditor /></RequirePermission> },
          { path: '/app/contacts', element: <RequirePermission permission="contacts.view"><FirstVisit of="contacts" title={labels.contacts.title}><ContactsList /></FirstVisit></RequirePermission> },
          { path: '/app/contacts/new', element: <Navigate to="/app/contacts?create=1" replace /> },
          { path: '/app/contacts/duplicates', element: <RequirePermission permission="contacts.view"><ContactDuplicates /></RequirePermission> },
          { path: '/app/contacts/:id', element: <RequirePermission permission="contacts.view"><ContactDetail /></RequirePermission> },
          { path: '/app/contacts/:id/edit', element: <ContactEditLink /> },
          { path: '/app/documents/:id/certificate/:responseId', element: <RequirePermission permission="documents.view">{withSuspense(<CertificatePage />)}</RequirePermission> },
          { path: '/app/campaigns', element: <RequirePermission permission="campaigns.view">{withSuspense(<FirstVisit of="campaigns" title={labels.campaigns.title}><CampaignsPage /></FirstVisit>)}</RequirePermission> },
          { path: '/app/campaigns/new', element: <RequirePermission permission="campaigns.create">{withSuspense(<CampaignEditor />)}</RequirePermission> },
          { path: '/app/campaigns/:id', element: <RequirePermission permission="campaigns.view">{withSuspense(<CampaignPage />)}</RequirePermission> },
          { path: '/app/inbox', element: <RequirePermission permission="leads.view">{withSuspense(<FirstVisit of="inbox" title={labels.inbox.title}><InboxPage /></FirstVisit>)}</RequirePermission> },
          { path: '/app/approvals/:id', element: withSuspense(<AutomationApprovalPage />) },
          { path: '/app/tasks', element: <RequirePermission permission="tasks.view">{withSuspense(<FirstVisit of="tasks" title={labels.nav.tasks}><TaskBoardPage /></FirstVisit>)}</RequirePermission> },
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
          {
            element: <SettingsLayout />,
            children: [
              { path: '/app/settings', element: <SettingsHome /> },
              { path: '/app/settings/firm', element: <FirmSettings /> },
              { path: '/app/settings/money', element: <RequirePermission permission="settings.workspace"><MoneySettings /></RequirePermission> },
              { path: '/app/settings/branches', element: <BranchesSettings /> },
              { path: '/app/settings/users', element: <UsersSettings /> },
              { path: '/app/settings/roles', element: <RolesSettings /> },
              { path: '/app/settings/roles/:id', element: <RoleEditor /> },
              { path: '/app/settings/profile', element: <ProfileSettings /> },
              { path: '/app/settings/notifications', element: <NotificationSettings /> },
              { path: '/app/settings/questionnaire', element: <QuestionnaireSettings /> },
              { path: '/app/settings/task-tags', element: <TaskTagsSettings /> },
              { path: '/app/settings/contact-tags', element: <ContactTagsSettings /> },
              { path: '/app/settings/pipelines', element: <RequirePermission permission="settings.workspace"><PipelinesSettings /></RequirePermission> },
              { path: '/app/settings/close-reasons', element: <CloseReasons /> },
              { path: '/app/settings/automations', element: <RequirePermission permission="settings.workspace"><AutomationsList /></RequirePermission> },
              { path: '/app/settings/automations/:id', element: <RequirePermission permission="settings.workspace"><AutomationBuilder /></RequirePermission> },
              { path: '/app/settings/audit', element: <RequirePermission permission="settings.workspace"><AuditLog /></RequirePermission> },
              { path: '/app/settings/privacy', element: <RequirePermission permission="data.export"><DataPrivacy /></RequirePermission> },
              { path: '/app/settings/billing', element: <RequirePermission permission="settings.workspace"><BillingSettings /></RequirePermission> },
              { path: '/app/settings/layouts', element: <RequirePermission permission="settings.workspace">{withSuspense(<LayoutsSettings />)}</RequirePermission> },
              { path: '/app/settings/objects', element: <RequirePermission permission="settings.workspace">{withSuspense(<CustomObjectsSettings />)}</RequirePermission> },
              { path: '/app/settings/portal', element: <RequirePermission permission="settings.workspace">{withSuspense(<PortalSettings />)}</RequirePermission> },
              { path: '/app/settings/setup', element: <RequirePermission permission="settings.workspace"><SetupTemplates /></RequirePermission> },
              { path: '/app/settings/developer', element: <RequirePermission permission="settings.workspace"><DeveloperSettings /></RequirePermission> },
              { path: '/app/settings/whatsapp', element: <RequirePermission permission="settings.workspace"><WhatsAppSettings /></RequirePermission> },
              { path: '/app/settings/ad-conversions', element: <RequirePermission permission="settings.workspace"><AdConversions /></RequirePermission> },
              { path: '/app/settings/sequences', element: <RequirePermission permission="settings.workspace"><SequencesSettings /></RequirePermission> },
              { path: '/app/settings/contracts', element: <RequirePermission permission="settings.workspace">{withSuspense(<ContractTemplatesSettings />)}</RequirePermission> },
              { path: '/app/settings/messages', element: <RequirePermission permission="settings.workspace"><MessageTemplatesSettings /></RequirePermission> },
              { path: '/app/settings/checklists', element: <RequirePermission permission="settings.workspace"><ChecklistsSettings /></RequirePermission> },
              { path: '/app/settings/teams', element: <Navigate to="/app/settings/users?tab=teams" replace /> },
              { path: '/app/settings/validation', element: <RequirePermission permission="settings.workspace">{withSuspense(<ValidationRules />)}</RequirePermission> },
              { path: '/app/settings/fields', element: <RequirePermission permission="settings.workspace"><FieldsSettings /></RequirePermission> },
              { path: '/app/settings/lead-sources', element: <RequirePermission permission="settings.workspace">{withSuspense(<LeadSources />)}</RequirePermission> },
              { path: '/app/settings/lead-sources/:id', element: <RequirePermission permission="settings.workspace">{withSuspense(<LeadSourceDetailPage />)}</RequirePermission> },
              { path: '/app/settings/lead-assignment', element: <RequirePermission permission="settings.workspace">{withSuspense(<LeadAssignment />)}</RequirePermission> },
            ],
          },
          { path: '*', element: <NotFound /> },
        ],
      },
    ],
  },
    ],
  },
]);

export function App() {
  return (
    <Suspense fallback={<Loading />}>
      <RouterProvider router={router} />
    </Suspense>
  );
}

/** A page that fails to load: after a release, reload once into the new version; otherwise explain and offer Reload. */
/** Leads are for those who see leads or what is in the pipeline: each sees their part of the one list. */
function RequireLeads({ children }: { children: React.ReactNode }) {
  const { can } = useSession();
  return can('deals.view') ? children : <RequirePermission permission="leads.view">{children}</RequirePermission>;
}

/** Links to the old Deals screen open the same thing on Leads: its board, list or forecast, with the pipeline chosen. */
function PipelineLink() {
  const [params] = useSearchParams();
  const next = new URLSearchParams();
  for (const k of ['pipeline', 'owner', 'source']) if (params.get(k)) next.set(k, params.get(k)!);
  const filters = params.get('dt');
  // The stage column is the lead's status column now.
  if (filters) next.set('dt', filters.replaceAll('"col":"stage"', '"col":"status"'));
  else if (params.get('view') !== 'list') next.set('view', params.get('view') === 'forecast' ? 'forecast' : 'board');
  if (params.get('add')) next.set('create', '1');
  return <Navigate to={`/app/leads?${next.toString()}`} replace />;
}

function RouteError() {
  const error = useRouteError() as Error | undefined;
  const chunk = /dynamically imported module|Importing a module script failed|error loading dynamically imported|Failed to fetch/i.test(String(error?.message ?? error));
  const [retrying] = useState(() => chunk && !sessionStorage.getItem('archcrm.chunk-reload'));
  useEffect(() => {
    if (!retrying) return;
    sessionStorage.setItem('archcrm.chunk-reload', '1');
    window.location.reload();
  }, [retrying]);
  if (retrying) return null;
  return (
    <div className="route-error">
      <h1>{labels.update.errorTitle}</h1>
      <p>{chunk ? labels.update.body : labels.update.errorBody}</p>
      <button type="button" className="route-error-btn" onClick={() => window.location.reload()}>
        {labels.update.reload}
      </button>
    </div>
  );
}
