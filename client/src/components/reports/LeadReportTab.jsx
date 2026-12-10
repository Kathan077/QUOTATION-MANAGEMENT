import { Flame, IndianRupee, Target, TrendingUp } from 'lucide-react';
import { formatCurrency } from '../../utils/formatCurrency';
import Card from '../common/Card';
import DataTable from '../common/DataTable';
import StatCard from '../common/StatCard';
import StatusBadge from '../common/StatusBadge';
import './QuotationReportTab.css';
import './LeadReportTab.css';

export function LeadReportTab({ data }) {
  const summary = data?.summary || {};
  const breakdown = data?.breakdown || {};

  const rows = Object.entries(breakdown).map(([category, info]) => ({
    category,
    count: info?.count ?? 0,
    estimatedValue: info?.estimatedValue ?? info?.totalValue ?? 0,
  }));

  const columns = [
    { key: 'category', title: 'Category', render: (r) => <StatusBadge status={r.category} /> },
    { key: 'count', title: 'Leads Count' },
    {
      key: 'estimatedValue',
      title: 'Estimated Value',
      render: (r) => formatCurrency(r.estimatedValue),
    },
  ];

  return (
    <div>
      <div className="report-stats-grid">
        <StatCard
          label="Total Leads"
          value={summary.totalLeads ?? 0}
          meta={`${summary.newLeads ?? 0} new`}
          icon={Target}
          tone="blue"
        />
        <StatCard
          label="Hot & Warm"
          value={(summary.hotLeads ?? 0) + (summary.warmLeads ?? 0)}
          meta={`${summary.hotLeads ?? 0} hot • ${summary.warmLeads ?? 0} warm`}
          icon={Flame}
          tone="red"
        />
        <StatCard
          label="Conversion Rate"
          value={`${summary.conversionRatePercent ?? 0}%`}
          meta={`${summary.convertedLeads ?? 0} converted`}
          icon={TrendingUp}
          tone="green"
        />
        <StatCard
          label="Estimated Pipeline"
          value={formatCurrency(summary.totalEstimatedValue)}
          icon={IndianRupee}
          tone="amber"
        />
      </div>

      <Card title="Lead Category Breakdown">
        <DataTable columns={columns} data={rows} rowKey="category" />
      </Card>
    </div>
  );
}

export default LeadReportTab;
