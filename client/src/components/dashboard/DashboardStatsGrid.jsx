import { AlertTriangle, Building2, CalendarClock, FileText } from 'lucide-react';
import { formatCurrency } from '../../utils/formatCurrency';
import StatCard from '../common/StatCard';
import './DashboardStatsGrid.css';

export function DashboardStatsGrid({ overview = {} }) {
  return (
    <div className="dashboard-stats-grid">
      <StatCard
        label="Customers & Leads"
        value={overview.totalCustomers ?? 0}
        meta={`${overview.totalLeads ?? 0} active/recorded leads`}
        icon={Building2}
        tone="blue"
      />
      <StatCard
        label="Total Quotations"
        value={overview.totalQuotationsCreated ?? 0}
        meta={`${overview.pendingQuotations ?? 0} pending • ${overview.acceptedQuotations ?? 0} won`}
        icon={FileText}
        tone="amber"
      />
      <StatCard
        label="Won Value"
        value={formatCurrency(overview.wonValue)}
        meta={`Pipeline: ${formatCurrency(overview.totalPipelineValue)}`}
        icon={CalendarClock}
        tone="green"
      />
      <StatCard
        label="Follow-up Alerts"
        value={overview.overdueFollowUpsCount ?? 0}
        meta={`${overview.dueTodayFollowUpsCount ?? 0} due today • ${overview.upcomingFollowUpsCount ?? 0} upcoming`}
        icon={AlertTriangle}
        tone={overview.overdueFollowUpsCount > 0 ? 'red' : 'amber'}
      />
    </div>
  );
}

export default DashboardStatsGrid;
