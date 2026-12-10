import { formatDate } from '../../utils/formatDate';
import DataTable from '../common/DataTable';
import StatusBadge from '../common/StatusBadge';
import './CustomerFollowUpList.css';

export function CustomerFollowUpList({ followUps = [], loading = false }) {
  const columns = [
    {
      key: 'scheduledDate',
      title: 'Scheduled Date',
      render: (row) => formatDate(row.scheduledDate || row.nextFollowUpDate),
    },
    {
      key: 'purpose',
      title: 'Purpose / Notes',
      render: (row) => row.purpose || row.notes || '—',
    },
    {
      key: 'assignedTo',
      title: 'Employee',
      render: (row) => row.assignedTo?.name || '—',
    },
    {
      key: 'status',
      title: 'Status',
      render: (row) => <StatusBadge status={row.isOverdue ? 'Overdue' : row.status} />,
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={followUps}
      loading={loading}
      emptyTitle="No follow-ups recorded"
      emptyDescription="Follow-up activities scheduled for this customer will appear here."
    />
  );
}

export default CustomerFollowUpList;
