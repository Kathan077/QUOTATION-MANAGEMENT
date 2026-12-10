import { Navigate, Route, Routes } from 'react-router-dom';
import PermissionGuard from '../components/auth/PermissionGuard';
import ProtectedRoute from '../components/auth/ProtectedRoute';
import Card from '../components/common/Card';
import PageHeader from '../components/common/PageHeader';
import MainLayout from '../components/layout/MainLayout';
import { PERMISSIONS } from '../config/permissions';
import { ROUTES } from '../config/routes';
import ActivityLogsPage from '../pages/activity/ActivityLogsPage';
import LoginPage from '../pages/auth/LoginPage';
import ProfilePage from '../pages/auth/ProfilePage';
import CustomerDetailsPage from '../pages/customers/CustomerDetailsPage';
import CustomersListPage from '../pages/customers/CustomersListPage';
import DashboardPage from '../pages/dashboard/DashboardPage';
import NotFoundPage from '../pages/errors/NotFoundPage';
import UnauthorizedPage from '../pages/errors/UnauthorizedPage';
import FollowUpDashboardPage from '../pages/followups/FollowUpDashboardPage';
import FollowUpsListPage from '../pages/followups/FollowUpsListPage';
import LeadDetailsPage from '../pages/leads/LeadDetailsPage';
import LeadsListPage from '../pages/leads/LeadsListPage';
import NotificationsPage from '../pages/notifications/NotificationsPage';
import ProductDetailsPage from '../pages/products/ProductDetailsPage';
import ProductsListPage from '../pages/products/ProductsListPage';
import QuotationCreatePage from '../pages/quotations/QuotationCreatePage';
import QuotationDetailsPage from '../pages/quotations/QuotationDetailsPage';
import QuotationEditPage from '../pages/quotations/QuotationEditPage';
import QuotationRevisePage from '../pages/quotations/QuotationRevisePage';
import QuotationsListPage from '../pages/quotations/QuotationsListPage';
import ReportsPage from '../pages/reports/ReportsPage';
import CompanySettingsPage from '../pages/settings/CompanySettingsPage';
import UserDetailsPage from '../pages/users/UserDetailsPage';
import UsersListPage from '../pages/users/UsersListPage';

function ModulePlaceholder({ title }) {
  return (
    <div>
      <PageHeader title={title} subtitle="Module scaffold ready for implementation" />
      <Card>
        <p className="text-muted">This module route is wired and permission-protected.</p>
      </Card>
    </div>
  );
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path={ROUTES.LOGIN} element={<LoginPage />} />

      <Route
        element={
          <ProtectedRoute>
            <MainLayout />
          </ProtectedRoute>
        }
      >
        <Route path={ROUTES.DASHBOARD} element={<DashboardPage />} />
        <Route path={ROUTES.PROFILE} element={<ProfilePage />} />
        <Route path={ROUTES.NOTIFICATIONS} element={<NotificationsPage />} />

        <Route
          path={ROUTES.CUSTOMERS}
          element={
            <PermissionGuard module={PERMISSIONS.CUSTOMERS.VIEW[0]} action={PERMISSIONS.CUSTOMERS.VIEW[1]}>
              <CustomersListPage />
            </PermissionGuard>
          }
        />
        <Route
          path={ROUTES.CUSTOMER_DETAILS}
          element={
            <PermissionGuard module={PERMISSIONS.CUSTOMERS.VIEW[0]} action={PERMISSIONS.CUSTOMERS.VIEW[1]}>
              <CustomerDetailsPage />
            </PermissionGuard>
          }
        />
        <Route
          path={ROUTES.LEADS}
          element={
            <PermissionGuard module={PERMISSIONS.LEADS.VIEW[0]} action={PERMISSIONS.LEADS.VIEW[1]}>
              <LeadsListPage />
            </PermissionGuard>
          }
        />
        <Route
          path={ROUTES.LEAD_DETAILS}
          element={
            <PermissionGuard module={PERMISSIONS.LEADS.VIEW[0]} action={PERMISSIONS.LEADS.VIEW[1]}>
              <LeadDetailsPage />
            </PermissionGuard>
          }
        />
        <Route
          path={ROUTES.PRODUCTS}
          element={
            <PermissionGuard module={PERMISSIONS.PRODUCTS.VIEW[0]} action={PERMISSIONS.PRODUCTS.VIEW[1]}>
              <ProductsListPage />
            </PermissionGuard>
          }
        />
        <Route
          path={ROUTES.PRODUCT_DETAILS}
          element={
            <PermissionGuard module={PERMISSIONS.PRODUCTS.VIEW[0]} action={PERMISSIONS.PRODUCTS.VIEW[1]}>
              <ProductDetailsPage />
            </PermissionGuard>
          }
        />
        <Route
          path={ROUTES.QUOTATIONS}
          element={
            <PermissionGuard module={PERMISSIONS.QUOTATIONS.VIEW[0]} action={PERMISSIONS.QUOTATIONS.VIEW[1]}>
              <QuotationsListPage />
            </PermissionGuard>
          }
        />
        <Route
          path={ROUTES.QUOTATION_CREATE}
          element={
            <PermissionGuard module={PERMISSIONS.QUOTATIONS.CREATE[0]} action={PERMISSIONS.QUOTATIONS.CREATE[1]}>
              <QuotationCreatePage />
            </PermissionGuard>
          }
        />
        <Route
          path={ROUTES.QUOTATION_EDIT}
          element={
            <PermissionGuard module={PERMISSIONS.QUOTATIONS.EDIT[0]} action={PERMISSIONS.QUOTATIONS.EDIT[1]}>
              <QuotationEditPage />
            </PermissionGuard>
          }
        />
        <Route
          path={ROUTES.QUOTATION_REVISE}
          element={
            <PermissionGuard module={PERMISSIONS.QUOTATIONS.REVISE[0]} action={PERMISSIONS.QUOTATIONS.REVISE[1]}>
              <QuotationRevisePage />
            </PermissionGuard>
          }
        />
        <Route
          path={ROUTES.QUOTATION_DETAILS}
          element={
            <PermissionGuard module={PERMISSIONS.QUOTATIONS.VIEW[0]} action={PERMISSIONS.QUOTATIONS.VIEW[1]}>
              <QuotationDetailsPage />
            </PermissionGuard>
          }
        />
        <Route
          path={ROUTES.FOLLOW_UPS}
          element={
            <PermissionGuard module={PERMISSIONS.FOLLOW_UPS.VIEW[0]} action={PERMISSIONS.FOLLOW_UPS.VIEW[1]}>
              <FollowUpDashboardPage />
            </PermissionGuard>
          }
        />
        <Route
          path={ROUTES.FOLLOW_UPS_LIST}
          element={
            <PermissionGuard module={PERMISSIONS.FOLLOW_UPS.VIEW[0]} action={PERMISSIONS.FOLLOW_UPS.VIEW[1]}>
              <FollowUpsListPage />
            </PermissionGuard>
          }
        />
        <Route
          path={ROUTES.REPORTS}
          element={
            <PermissionGuard module={PERMISSIONS.REPORTS.VIEW[0]} action={PERMISSIONS.REPORTS.VIEW[1]}>
              <ReportsPage />
            </PermissionGuard>
          }
        />
        <Route
          path={ROUTES.USERS}
          element={
            <PermissionGuard module={PERMISSIONS.USERS.MANAGE[0]} action={PERMISSIONS.USERS.MANAGE[1]}>
              <UsersListPage />
            </PermissionGuard>
          }
        />
        <Route
          path={ROUTES.USER_DETAILS}
          element={
            <PermissionGuard module={PERMISSIONS.USERS.MANAGE[0]} action={PERMISSIONS.USERS.MANAGE[1]}>
              <UserDetailsPage />
            </PermissionGuard>
          }
        />
        <Route
          path={ROUTES.SETTINGS}
          element={
            <PermissionGuard module={PERMISSIONS.SETTINGS.MANAGE[0]} action={PERMISSIONS.SETTINGS.MANAGE[1]}>
              <CompanySettingsPage />
            </PermissionGuard>
          }
        />
        <Route
          path={ROUTES.ACTIVITY_LOGS}
          element={
            <PermissionGuard module={PERMISSIONS.ACTIVITY_LOGS.VIEW[0]} action={PERMISSIONS.ACTIVITY_LOGS.VIEW[1]}>
              <ActivityLogsPage />
            </PermissionGuard>
          }
        />

        <Route path={ROUTES.UNAUTHORIZED} element={<UnauthorizedPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      <Route path="*" element={<Navigate to={ROUTES.DASHBOARD} replace />} />
    </Routes>
  );
}

export default AppRoutes;
