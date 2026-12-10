import { formatCurrency } from '../../utils/formatCurrency';
import { formatDate } from '../../utils/formatDate';
import DataTable from '../common/DataTable';
import StatusBadge from '../common/StatusBadge';
import './CustomerQuotationList.css';

export function CustomerQuotationList({ quotations = [], loading = false }) {
  const columns = [
    {
      key: 'quotationNumber',
      title: 'Quotation No.',
      render: (row) => (
        <span style={{ fontWeight: 600 }}>
          {row.quotationNumber} {row.revisionNumber ? `(${row.revisionNumber})` : ''}
        </span>
      ),
    },
    {
      key: 'quotationDate',
      title: 'Date',
      render: (row) => formatDate(row.quotationDate || row.createdAt),
    },
    {
      key: 'grandTotal',
      title: 'Amount',
      render: (row) => formatCurrency(row.grandTotal),
    },
    {
      key: 'status',
      title: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={quotations}
      loading={loading}
      emptyTitle="No quotations yet"
      emptyDescription="Quotations prepared for this customer will appear here."
    />
  );
}

export default CustomerQuotationList;
