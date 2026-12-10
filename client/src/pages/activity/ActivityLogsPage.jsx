import { useCallback, useEffect, useState } from 'react';
import { activityLogApi } from '../../api/activityLogApi';
import { getApiErrorMessage } from '../../api/axiosInstance';
import DataTable from '../../components/common/DataTable';
import FilterBar from '../../components/common/FilterBar';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import PageHeader from '../../components/common/PageHeader';
import Pagination from '../../components/common/Pagination';
import SearchBar from '../../components/common/SearchBar';
import Select from '../../components/common/Select';
import StatusBadge from '../../components/common/StatusBadge';
import { useToast } from '../../context/ToastContext';
import { useDebounce } from '../../hooks/useDebounce';
import { usePagination } from '../../hooks/usePagination';
import { formatDate, formatDateTime, formatTime } from '../../utils/formatDate';
import './ActivityLogsPage.css';

const MODULE_OPTIONS = [
  { value: 'AUTH', label: 'Auth' },
  { value: 'USER', label: 'Users' },
  { value: 'SETTINGS', label: 'Settings' },
  { value: 'CUSTOMER', label: 'Customers' },
  { value: 'LEAD', label: 'Leads' },
  { value: 'PRODUCT', label: 'Products' },
  { value: 'QUOTATION', label: 'Quotations' },
  { value: 'FOLLOW_UP', label: 'Follow-ups' },
  { value: 'SYSTEM', label: 'System' },
];

const toLocalIsoDate = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export function ActivityLogsPage() {
  const { showError } = useToast();
  const { page, limit, total, totalPages, setPage, setTotal, resetPage } = usePagination();

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const [moduleFilter, setModuleFilter] = useState('');
  const [datePreset, setDatePreset] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [selectedLog, setSelectedLog] = useState(null);

  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit };
      if (debouncedSearch) params.search = debouncedSearch;
      if (moduleFilter) params.module = moduleFilter;

      if (datePreset === 'today') {
        const today = toLocalIsoDate(new Date());
        params.fromDate = today;
        params.toDate = today;
      } else if (datePreset === 'yesterday') {
        const yest = new Date();
        yest.setDate(yest.getDate() - 1);
        const yestStr = toLocalIsoDate(yest);
        params.fromDate = yestStr;
        params.toDate = yestStr;
      } else if (datePreset === 'last7') {
        const end = new Date();
        const start = new Date();
        start.setDate(start.getDate() - 6);
        params.fromDate = toLocalIsoDate(start);
        params.toDate = toLocalIsoDate(end);
      } else if (datePreset === 'custom') {
        if (fromDate) params.fromDate = fromDate;
        if (toDate) params.toDate = toDate;
      }

      const res = await activityLogApi.getActivityLogs(params);
      setLogs(res.data || []);
      setTotal(res.meta?.total ?? (res.data?.length || 0));
    } catch (err) {
      showError(getApiErrorMessage(err, 'Failed to load activity logs.'));
    } finally {
      setLoading(false);
    }
  }, [page, limit, debouncedSearch, moduleFilter, datePreset, fromDate, toDate, setTotal, showError]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const columns = [
    {
      key: 'createdAt',
      title: 'Date & Time',
      render: (row) => (
        <div>
          <div style={{ fontWeight: 600 }}>{formatDate(row.createdAt)}</div>
          <div className="text-muted" style={{ fontSize: '0.75rem' }}>
            {formatTime(row.createdAt)}
          </div>
        </div>
      ),
    },
    {
      key: 'actor',
      title: 'User',
      render: (row) => (
        <div>
          <div style={{ fontWeight: 600 }}>{row.actorId?.name || row.actorName || 'System'}</div>
          <div className="text-muted" style={{ fontSize: '0.75rem' }}>
            {row.actorId?.email || ''}
          </div>
        </div>
      ),
    },
    {
      key: 'module',
      title: 'Module',
      render: (row) => <StatusBadge status={row.module || 'system'} tone="info" />,
    },
    {
      key: 'action',
      title: 'Action',
      render: (row) => <span style={{ fontWeight: 600 }}>{row.action}</span>,
    },
    {
      key: 'description',
      title: 'Details',
      render: (row) => row.description || row.entityLabel || '—',
    },
  ];

  return (
    <div>
      <PageHeader
        title="Activity Logs"
        subtitle="Centralized system audit trail of user actions across all modules"
      />

      <FilterBar>
        <SearchBar
          value={search}
          onChange={(val) => {
            setSearch(val);
            resetPage();
          }}
          placeholder="Search action, description, or entity..."
        />
        <div className="filter-bar-item">
          <Select
            value={moduleFilter}
            onChange={(e) => {
              setModuleFilter(e.target.value);
              resetPage();
            }}
            placeholder="All Modules"
            options={MODULE_OPTIONS}
          />
        </div>
        <div className="filter-bar-item">
          <Select
            value={datePreset}
            onChange={(e) => {
              setDatePreset(e.target.value);
              resetPage();
            }}
            placeholder="All Days"
            options={[
              { value: 'today', label: 'Today' },
              { value: 'yesterday', label: 'Yesterday' },
              { value: 'last7', label: 'Last 7 Days' },
              { value: 'custom', label: 'Custom Range' },
            ]}
          />
        </div>
        {datePreset === 'custom' && (
          <>
            <div className="filter-bar-item">
              <Input
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  resetPage();
                }}
              />
            </div>
            <div className="filter-bar-item">
              <Input
                type="date"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value);
                  resetPage();
                }}
              />
            </div>
          </>
        )}
      </FilterBar>

      <DataTable
        columns={columns}
        data={logs}
        loading={loading}
        onRowClick={(row) => setSelectedLog(row)}
        emptyTitle="No activity logs found"
        emptyDescription="System audit entries will appear here as users interact with the software."
      />

      <Pagination
        page={page}
        totalPages={totalPages}
        total={total}
        onPageChange={setPage}
      />

      <Modal
        isOpen={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        size="md"
        title="Activity Log Details"
      >
        {selectedLog && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.88rem' }}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                gap: '0.75rem',
                padding: '0.75rem 0.9rem',
                borderRadius: '10px',
                background: 'rgba(248, 250, 252, 0.85)',
                border: '1px solid var(--color-border)',
              }}
            >
              <div>
                <div className="text-muted" style={{ fontSize: '0.74rem' }}>Date &amp; Time</div>
                <div style={{ fontWeight: 700 }}>{formatDateTime(selectedLog.createdAt, true)}</div>
              </div>
              <div>
                <div className="text-muted" style={{ fontSize: '0.74rem' }}>User</div>
                <div style={{ fontWeight: 600 }}>
                  {selectedLog.actorId?.name || selectedLog.actorName || 'System'}
                </div>
                {selectedLog.actorRole && (
                  <div className="text-muted" style={{ fontSize: '0.74rem' }}>{selectedLog.actorRole}</div>
                )}
              </div>
              <div>
                <div className="text-muted" style={{ fontSize: '0.74rem' }}>Module</div>
                <div style={{ marginTop: '0.15rem' }}>
                  <StatusBadge status={selectedLog.module || 'SYSTEM'} tone="info" />
                </div>
              </div>
              <div>
                <div className="text-muted" style={{ fontSize: '0.74rem' }}>Action</div>
                <div style={{ fontWeight: 700 }}>{selectedLog.action}</div>
              </div>
            </div>

            <div>
              <div className="text-muted" style={{ fontSize: '0.75rem', marginBottom: '0.2rem' }}>Description</div>
              <div style={{ fontWeight: 500 }}>{selectedLog.description || '—'}</div>
            </div>

            {selectedLog.entityRef && (
              <div>
                <div className="text-muted" style={{ fontSize: '0.75rem', marginBottom: '0.2rem' }}>Reference</div>
                <div style={{ fontWeight: 600 }}>{selectedLog.entityRef}</div>
              </div>
            )}

            {selectedLog.ipAddress && (
              <div>
                <div className="text-muted" style={{ fontSize: '0.75rem', marginBottom: '0.2rem' }}>IP Address</div>
                <div style={{ fontFamily: 'monospace', fontSize: '0.82rem' }}>{selectedLog.ipAddress}</div>
              </div>
            )}

            {selectedLog.metadata && Object.keys(selectedLog.metadata).length > 0 && (
              <div>
                <div className="text-muted" style={{ fontSize: '0.75rem', marginBottom: '0.2rem' }}>Metadata</div>
                <pre
                  style={{
                    margin: 0,
                    padding: '0.65rem 0.8rem',
                    borderRadius: '8px',
                    background: 'rgba(15, 23, 42, 0.05)',
                    fontSize: '0.78rem',
                    overflowX: 'auto',
                  }}
                >
                  {JSON.stringify(selectedLog.metadata, null, 2)}
                </pre>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

export default ActivityLogsPage;
