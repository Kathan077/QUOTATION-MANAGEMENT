import { CalendarCheck2, FilePlus2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { dashboardApi } from '../../api/dashboardApi';
import Button from '../../components/common/Button';
import Loader from '../../components/common/Loader';
import DashboardStatsGrid from '../../components/dashboard/DashboardStatsGrid';
import EmployeeActivityWidget from '../../components/dashboard/EmployeeActivityWidget';
import FollowUpAlertPanel from '../../components/dashboard/FollowUpAlertPanel';
import LeadCategorySummary from '../../components/dashboard/LeadCategorySummary';
import QuickAccessPanel from '../../components/dashboard/QuickAccessPanel';
import RecentQuotationsWidget from '../../components/dashboard/RecentQuotationsWidget';
import { PERMISSIONS } from '../../config/permissions';
import { ROUTES } from '../../config/routes';
import { useAuth } from '../../hooks/useAuth';
import { useFetch } from '../../hooks/useFetch';
import { usePermission } from '../../hooks/usePermission';
import './DashboardPage.css';

export function DashboardPage() {
  const { user } = useAuth();
  const { can } = usePermission();
  const { data, loading, error, refetch } = useFetch(() => dashboardApi.getSummary(), []);

  const todayLabel = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div>
      <section className="dashboard-hero">
        <div>
          <span className="dashboard-hero-kicker">{todayLabel}</span>
          <h1>Welcome back, {user?.name || 'User'}</h1>
          <p>MechTech Engineers — Quotation &amp; Follow-up Management Overview</p>
        </div>

        <div className="dashboard-hero-actions">
          {can(...PERMISSIONS.QUOTATIONS.CREATE) && (
            <Link to={ROUTES.QUOTATIONS}>
              <Button>
                <FilePlus2 size={16} />
                <span>Quotations</span>
              </Button>
            </Link>
          )}
          {can(...PERMISSIONS.FOLLOW_UPS.VIEW) && (
            <Link to={ROUTES.FOLLOW_UPS}>
              <Button variant="secondary">
                <CalendarCheck2 size={16} />
                <span>Follow-up Board</span>
              </Button>
            </Link>
          )}
        </div>
      </section>

      {loading ? (
        <Loader text="Loading workspace metrics..." />
      ) : error ? (
        <div className="card" style={{ padding: '1.25rem' }}>
          <p className="text-danger">{error}</p>
          <div className="mt-sm">
            <Button size="sm" onClick={() => refetch()}>
              Retry
            </Button>
          </div>
        </div>
      ) : (
        <>
          <DashboardStatsGrid overview={data?.overview} />

          <div className="dashboard-main-grid">
            <div className="dashboard-col">
              <RecentQuotationsWidget quotations={data?.recentQuotations} />
              <FollowUpAlertPanel
                overdue={data?.overdueFollowUps}
                upcoming={data?.upcomingFollowUps}
              />
            </div>

            <div className="dashboard-col">
              <LeadCategorySummary summary={data?.leadCategorySummary} />
              <QuickAccessPanel />
            </div>
          </div>

          <EmployeeActivityWidget employees={data?.employeeActivityOverview} />
        </>
      )}
    </div>
  );
}

export default DashboardPage;
