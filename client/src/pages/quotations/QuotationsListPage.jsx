import { useCallback, useEffect, useState } from 'react';
import { Download, Edit2, Eye, GitBranch, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getApiErrorMessage } from '../../api/axiosInstance';
import { quotationApi } from '../../api/quotationApi';
import Button from '../../components/common/Button';
import DataTable from '../../components/common/DataTable';
import FilterBar from '../../components/common/FilterBar';
import PageHeader from '../../components/common/PageHeader';
import Pagination from '../../components/common/Pagination';
import SearchBar from '../../components/common/SearchBar';
import Select from '../../components/common/Select';
import StatusBadge from '../../components/common/StatusBadge';
import { QUOTATION_STATUSES } from '../../config/constants';
import { PERMISSIONS } from '../../config/permissions';
import { ROUTES } from '../../config/routes';
import { useToast } from '../../context/ToastContext';
import { useDebounce } from '../../hooks/useDebounce';
import { usePagination } from '../../hooks/usePagination';
import { usePermission } from '../../hooks/usePermission';
import { formatCurrency } from '../../utils/formatCurrency';
import { formatDate } from '../../utils/formatDate';
import './QuotationsListPage.css';

export function QuotationsListPage() {
  const { can } = usePermission();
  const { showError } = useToast();
  const { page, limit, total, totalPages, setPage, setTotal, resetPage } = usePagination();

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const [statusFilter, setStatusFilter] = useState('');
  const [latestOnly, setLatestOnly] = useState('true');

  const [quotations, setQuotations] = useState([]);
  const [loading, setLoading] = useState(true);

  const canCreate = can(...PERMISSIONS.QUOTATIONS.CREATE);
  const canEdit = can(...PERMISSIONS.QUOTATIONS.EDIT);
  const canRevise = can(...PERMISSIONS.QUOTATIONS.REVISE);
  const canPdf = can(...PERMISSIONS.QUOTATIONS.DOWNLOAD_PDF);

  const fetchQuotations = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit };
      if (debouncedSearch) params.search = debouncedSearch;
      if (statusFilter) params.status = statusFilter;
      if (latestOnly !== '') params.latestOnly = latestOnly;

      const res = await quotationApi.getQuotations(params);
      setQuotations(res.data || []);
      setTotal(res.meta?.total ?? (res.data?.length || 0));
    } catch (err) {
      showError(getApiErrorMessage(err, 'Failed to load quotations.'));
    } finally {
      setLoading(false);
    }
  }, [page, limit, debouncedSearch, statusFilter, latestOnly, setTotal, showError]);

  useEffect(() => {
    fetchQuotations();
  }, [fetchQuotations]);

  const handleDownloadPdf = async (row) => {
    try {
      const blob = await quotationApi.fetchPdfBlob(row._id, false);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${(row.quotationNumber || 'quotation').replace(/[/\\]/g, '-')}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      showError(getApiErrorMessage(err, 'Failed to generate quotation PDF.'));
    }
  };

  const columns = [
    {
      key: 'quotationNumber',
      title: 'Quotation No.',
      render: (row) => (
        <div>
          <div style={{ fontWeight: 700 }}>
            {row.quotationNumber}{' '}
            <span className="text-muted" style={{ fontWeight: 500, fontSize: '0.76rem' }}>
              ({row.revisionNumber || 'R0'})
            </span>
          </div>
          <div className="text-muted" style={{ fontSize: '0.76rem' }}>
            {formatDate(row.quotationDate || row.createdAt)}
          </div>
        </div>
      ),
    },
    {
      key: 'customer',
      title: 'Customer',
      render: (row) => (
        <div>
          <div style={{ fontWeight: 600 }}>
            {row.customerSnapshot?.companyName ||
              (row.customerId || row.customer)?.companyName ||
              '—'}
          </div>
          <div className="text-muted" style={{ fontSize: '0.76rem' }}>
            {row.customerSnapshot?.contactPersonName || ''}
          </div>
        </div>
      ),
    },
    {
      key: 'grandTotal',
      title: 'Amount',
      render: (row) => <span style={{ fontWeight: 700 }}>{formatCurrency(row.grandTotal)}</span>,
    },
    {
      key: 'validityDate',
      title: 'Valid Until',
      render: (row) => formatDate(row.validityDate),
    },
    {
      key: 'status',
      title: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      title: 'Actions',
      render: (row) => (
        <div className="qtn-actions-cell">
          <Link to={`${ROUTES.QUOTATIONS}/${row._id}`}>
            <Button variant="secondary" size="sm">
              <Eye size={14} />
              <span>View</span>
            </Button>
          </Link>

          {canEdit && row.status === 'Draft' && (
            <Link to={`${ROUTES.QUOTATIONS}/${row._id}/edit`}>
              <Button variant="secondary" size="sm">
                <Edit2 size={14} />
                <span>Edit</span>
              </Button>
            </Link>
          )}

          {canRevise && row.isLatestRevision && row.status !== 'Draft' && (
            <Link to={`${ROUTES.QUOTATIONS}/${row._id}/revise`}>
              <Button variant="secondary" size="sm">
                <GitBranch size={14} />
                <span>Revise</span>
              </Button>
            </Link>
          )}

          {canPdf && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => handleDownloadPdf(row)}
              title="Download A4 PDF"
            >
              <Download size={14} />
              <span>PDF</span>
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Quotations"
        subtitle="Create technical quotations, manage revisions, track statuses, and download A4 PDFs"
        actions={
          canCreate && (
            <Link to={ROUTES.QUOTATION_CREATE}>
              <Button>
                <Plus size={16} />
                <span>New Quotation</span>
              </Button>
            </Link>
          )
        }
      />

      <FilterBar>
        <SearchBar
          value={search}
          onChange={(val) => {
            setSearch(val);
            resetPage();
          }}
          placeholder="Search quotation number or customer name..."
        />
        <div className="filter-bar-item">
          <Select
            name="status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              resetPage();
            }}
            placeholder="All Statuses"
            options={QUOTATION_STATUSES}
          />
        </div>
        <div className="filter-bar-item">
          <Select
            name="latestOnly"
            value={latestOnly}
            onChange={(e) => {
              setLatestOnly(e.target.value);
              resetPage();
            }}
            options={[
              { value: 'true', label: 'Latest Revisions Only' },
              { value: '', label: 'All Revisions' },
            ]}
          />
        </div>
      </FilterBar>

      <DataTable
        columns={columns}
        data={quotations}
        loading={loading}
        emptyTitle="No quotations found"
        emptyDescription="Create your first quotation or adjust your filters."
      />

      <Pagination
        page={page}
        totalPages={totalPages}
        total={total}
        onPageChange={setPage}
      />
    </div>
  );
}

export default QuotationsListPage;
