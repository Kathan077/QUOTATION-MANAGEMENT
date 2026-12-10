import { formatCurrency } from '../../utils/formatCurrency';
import Card from '../common/Card';
import DataTable from '../common/DataTable';
import StatusBadge from '../common/StatusBadge';
import './EmployeeReportTab.css';

export function EmployeeReportTab({ data }) {
  const employees = data?.employees || [];

  const columns = [
    {
      key: 'name',
      title: 'Employee',
      render: (r) => (
        <div>
          <div style={{ fontWeight: 600 }}>{r.name}</div>
          <div className="text-muted" style={{ fontSize: '0.75rem' }}>
            {r.designation || r.email}
          </div>
        </div>
      ),
    },
    { key: 'quotationsCreated', title: 'Quotations' },
    {
      key: 'totalQuotedValue',
      title: 'Quoted Value',
      render: (r) => formatCurrency(r.totalQuotedValue),
    },
    { key: 'wonQuotations', title: 'Won' },
    { key: 'wonValue', title: 'Won Value', render: (r) => formatCurrency(r.wonValue) },
    { key: 'totalFollowUps', title: 'Follow-ups' },
    { key: 'pendingFollowUps', title: 'Pending' },
    {
      key: 'isActive',
      title: 'Status',
      render: (r) => <StatusBadge status={r.isActive ? 'Active' : 'Inactive'} />,
    },
  ];

  return (
    <Card title="Employee Activity & Performance Report">
      <DataTable
        columns={columns}
        data={employees}
        rowKey="employeeId"
        emptyTitle="No employee activity found"
      />
    </Card>
  );
}

export default EmployeeReportTab;
