import { CheckCircle2, Clock, FileText, IndianRupee } from 'lucide-react';
import { formatCurrency } from '../../utils/formatCurrency';
import Card from '../common/Card';
import DataTable from '../common/DataTable';
import StatCard from '../common/StatCard';
import StatusBadge from '../common/StatusBadge';
import './QuotationReportTab.css';

export function QuotationReportTab({ data }) {
  const summary = data?.summary || {};
  const statusMap = data?.statusBreakdown || {};
  const customerRows = data?.customerWiseSummary || [];

  const statusRows = Object.entries(statusMap).map(([status, info]) => ({
    status,
    count: info?.count ?? 0,
    totalValue: info?.totalValue ?? 0,
  }));

  const statusColumns = [
    { key: 'status', title: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    { key: 'count', title: 'Quotations' },
    { key: 'totalValue', title: 'Total Value', render: (r) => formatCurrency(r.totalValue) },
  ];

  const customerColumns = [
    {
      key: 'companyName',
      title: 'Customer',
      render: (r) => r.companyName || r.customerName || '—',
    },
    { key: 'count', title: 'Quotations', render: (r) => r.count ?? r.totalQuotations ?? 0 },
    {
      key: 'totalValue',
      title: 'Total Quoted Value',
      render: (r) => formatCurrency(r.totalValue ?? r.totalQuotedValue ?? 0),
    },
  ];

  return (
    <div>
      <div className="report-stats-grid">
        <StatCard
          label="Total Quotations"
          value={summary.totalQuotations ?? 0}
          meta={`${summary.revisedCount ?? 0} revised • ${summary.expiredCount ?? 0} expired`}
          icon={FileText}
          tone="amber"
        />
        <StatCard
          label="Pending"
          value={summary.pendingCount ?? 0}
          meta={`${summary.rejectedOrLostCount ?? 0} lost`}
          icon={Clock}
          tone="blue"
        />
        <StatCard
          label="Accepted (Won)"
          value={summary.acceptedCount ?? 0}
          meta={formatCurrency(summary.wonValue)}
          icon={CheckCircle2}
          tone="green"
        />
        <StatCard
          label="Total Quoted Value"
          value={formatCurrency(summary.totalQuotedValue)}
          icon={IndianRupee}
          tone="amber"
        />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1.25rem' }}>
        <Card title="Status Breakdown">
          <DataTable columns={statusColumns} data={statusRows} rowKey="status" />
        </Card>
        <Card title="Customer-wise Quotation Summary">
          <DataTable
            columns={customerColumns}
            data={customerRows}
            rowKey="customerId"
            emptyTitle="No customer records"
          />
        </Card>
      </div>
    </div>
  );
}

export default QuotationReportTab;
