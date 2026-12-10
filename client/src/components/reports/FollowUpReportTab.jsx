import { AlertTriangle, CalendarCheck2, CalendarClock, CheckCircle2 } from 'lucide-react';
import Card from '../common/Card';
import DataTable from '../common/DataTable';
import StatCard from '../common/StatCard';
import './QuotationReportTab.css';
import './FollowUpReportTab.css';

export function FollowUpReportTab({ data }) {
  const summary = data?.summary || {};
  const employeeWise = data?.employeeWise || [];
  const customerWise = data?.customerWise || [];

  const empColumns = [
    { key: 'name', title: 'Employee', render: (r) => r.name || r.employeeName || '—' },
    { key: 'total', title: 'Total', render: (r) => r.total ?? r.totalFollowUps ?? 0 },
    { key: 'pending', title: 'Pending', render: (r) => r.pending ?? r.pendingCount ?? 0 },
    { key: 'overdue', title: 'Overdue', render: (r) => r.overdue ?? r.overdueCount ?? 0 },
    { key: 'completed', title: 'Completed', render: (r) => r.completed ?? r.completedCount ?? 0 },
  ];

  const custColumns = [
    {
      key: 'companyName',
      title: 'Customer',
      render: (r) => r.companyName || r.customerName || '—',
    },
    { key: 'total', title: 'Total', render: (r) => r.total ?? r.count ?? 0 },
    { key: 'overdue', title: 'Overdue', render: (r) => r.overdue ?? r.overdueCount ?? 0 },
    { key: 'completed', title: 'Completed', render: (r) => r.completed ?? r.completedCount ?? 0 },
  ];

  return (
    <div>
      <div className="report-stats-grid">
        <StatCard
          label="Total Follow-ups"
          value={summary.total ?? summary.totalFollowUps ?? 0}
          icon={CalendarClock}
          tone="blue"
        />
        <StatCard
          label="Due Today"
          value={summary.dueToday ?? summary.todayCount ?? 0}
          icon={CalendarCheck2}
          tone="amber"
        />
        <StatCard
          label="Overdue"
          value={summary.overdue ?? summary.overdueCount ?? 0}
          icon={AlertTriangle}
          tone="red"
        />
        <StatCard
          label="Completed"
          value={summary.completed ?? summary.completedCount ?? 0}
          icon={CheckCircle2}
          tone="green"
        />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1.25rem' }}>
        <Card title="Employee-wise Follow-up Report">
          <DataTable columns={empColumns} data={employeeWise} rowKey="employeeId" />
        </Card>
        <Card title="Customer-wise Follow-up Summary">
          <DataTable columns={custColumns} data={customerWise} rowKey="customerId" />
        </Card>
      </div>
    </div>
  );
}

export default FollowUpReportTab;
