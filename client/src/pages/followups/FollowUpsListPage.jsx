import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, CalendarClock, CheckCircle2, Eye, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getApiErrorMessage } from '../../api/axiosInstance';
import { followUpApi } from '../../api/followUpApi';
import { userApi } from '../../api/userApi';
import Button from '../../components/common/Button';
import DataTable from '../../components/common/DataTable';
import FilterBar from '../../components/common/FilterBar';
import PageHeader from '../../components/common/PageHeader';
import Pagination from '../../components/common/Pagination';
import SearchBar from '../../components/common/SearchBar';
import Select from '../../components/common/Select';
import StatusBadge from '../../components/common/StatusBadge';
import FollowUpDetailsModal from '../../components/followups/FollowUpDetailsModal';
import FollowUpRecordModal from '../../components/followups/FollowUpRecordModal';
import FollowUpRescheduleModal from '../../components/followups/FollowUpRescheduleModal';
import FollowUpScheduleModal from '../../components/followups/FollowUpScheduleModal';
import { PERMISSIONS } from '../../config/permissions';
import { ROUTES } from '../../config/routes';
import { useNotifications } from '../../context/NotificationContext';
import { useToast } from '../../context/ToastContext';
import { useDebounce } from '../../hooks/useDebounce';
import { useModal } from '../../hooks/useModal';
import { usePagination } from '../../hooks/usePagination';
import { usePermission } from '../../hooks/usePermission';
import { formatDate } from '../../utils/formatDate';
import './FollowUpsListPage.css';

export function FollowUpsListPage() {
  const { can } = usePermission();
  const { showSuccess, showError } = useToast();
  const { refreshSummary } = useNotifications();
  const { page, limit, total, totalPages, setPage, setTotal, resetPage } = usePagination();

  const scheduleModal = useModal();
  const recordModal = useModal();
  const rescheduleModal = useModal();
  const detailsModal = useModal();

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const [bucket, setBucket] = useState('');
  const [followUpType, setFollowUpType] = useState('');
  const [priority, setPriority] = useState('');
  const [assignedTo, setAssignedTo] = useState('');

  const [followUps, setFollowUps] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const canViewAll = can(...PERMISSIONS.FOLLOW_UPS.VIEW_ALL);
  const canCreate = can(...PERMISSIONS.FOLLOW_UPS.CREATE);
  const canRecord = can(...PERMISSIONS.FOLLOW_UPS.RECORD_OUTCOME);
  const canReschedule = can(...PERMISSIONS.FOLLOW_UPS.RESCHEDULE);

  useEffect(() => {
    if (canViewAll) {
      userApi
        .getAssignableEmployees()
        .then((list) => setEmployees(Array.isArray(list) ? list : []))
        .catch(() => {});
    }
  }, [canViewAll]);

  const fetchFollowUps = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit };
      if (debouncedSearch) params.search = debouncedSearch;
      if (bucket) params.bucket = bucket;
      if (followUpType) params.followUpType = followUpType;
      if (priority) params.priority = priority;
      if (assignedTo) params.assignedTo = assignedTo;

      const res = await followUpApi.getFollowUps(params);
      setFollowUps(res.data || []);
      setTotal(res.meta?.total ?? (res.data?.length || 0));
    } catch (err) {
      showError(getApiErrorMessage(err, 'Failed to load follow-ups.'));
    } finally {
      setLoading(false);
    }
  }, [page, limit, debouncedSearch, bucket, followUpType, priority, assignedTo, setTotal, showError]);

  useEffect(() => {
    fetchFollowUps();
  }, [fetchFollowUps]);

  const handleSchedule = async (payload) => {
    setSaving(true);
    try {
      await followUpApi.scheduleFollowUp(payload);
      showSuccess('Follow-up scheduled.');
      scheduleModal.close();
      await Promise.all([fetchFollowUps(), refreshSummary()]);
    } finally {
      setSaving(false);
    }
  };

  const handleRecord = async (payload) => {
    setSaving(true);
    try {
      await followUpApi.recordActivity(recordModal.data._id, payload);
      showSuccess('Follow-up activity recorded.');
      recordModal.close();
      await Promise.all([fetchFollowUps(), refreshSummary()]);
    } finally {
      setSaving(false);
    }
  };

  const handleReschedule = async (payload) => {
    setSaving(true);
    try {
      await followUpApi.rescheduleFollowUp(rescheduleModal.data._id, payload);
      showSuccess('Follow-up rescheduled.');
      rescheduleModal.close();
      await Promise.all([fetchFollowUps(), refreshSummary()]);
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      key: 'customer',
      title: 'Customer & Quotation',
      render: (row) => {
        const qtn = row.quotationId || row.quotation;
        const isQuotationFollowUp = Boolean(qtn?._id || qtn || row.followUpType === 'Quotation');
        return (
          <div>
            <div style={{ fontWeight: 600 }}>
              {(row.customerId || row.customer)?.companyName || '—'}
            </div>
            <div className="flex items-center gap-xs" style={{ marginTop: '0.2rem', flexWrap: 'wrap' }}>
              {isQuotationFollowUp && (
                <StatusBadge status="Quotation Follow-up" tone="info" />
              )}
              <span className="text-muted" style={{ fontSize: '0.76rem' }}>
                {qtn?.quotationNumber || 'Normal Follow-up'}
              </span>
            </div>
          </div>
        );
      },
    },
    {
      key: 'scheduledDate',
      title: 'Due Date',
      render: (row) => formatDate(row.scheduledDate),
    },
    {
      key: 'purpose',
      title: 'Purpose',
      render: (row) => row.purpose || '—',
    },
    {
      key: 'assignedTo',
      title: 'Employee',
      render: (row) => row.assignedTo?.name || '—',
    },
    {
      key: 'status',
      title: 'Status',
      render: (row) => (
        <StatusBadge status={row.isOverdue && row.status !== 'Completed' ? 'Overdue' : row.status} />
      ),
    },
    {
      key: 'actions',
      title: 'Actions',
      render: (row) => {
        const isDone = ['Completed', 'Cancelled', 'Won', 'Lost', 'Quotation Sent'].includes(
          row.status
        );
        return (
          <div className="fu-list-actions">
            <Button variant="secondary" size="sm" onClick={() => detailsModal.open(row)}>
              <Eye size={14} />
              <span>View</span>
            </Button>
            {!isDone && canReschedule && (
              <Button variant="secondary" size="sm" onClick={() => rescheduleModal.open(row)}>
                <CalendarClock size={14} />
                <span>Reschedule</span>
              </Button>
            )}
            {!isDone && canRecord && (
              <Button size="sm" onClick={() => recordModal.open(row)}>
                <CheckCircle2 size={14} />
                <span>Record</span>
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div>
      <PageHeader
        title="All Follow-ups"
        subtitle="Search, filter, and monitor every scheduled and completed follow-up"
        actions={
          <>
            <Link to={ROUTES.FOLLOW_UPS}>
              <Button variant="secondary">
                <ArrowLeft size={16} />
                <span>Dashboard</span>
              </Button>
            </Link>
            {canCreate && (
              <Button onClick={() => scheduleModal.open(null)}>
                <Plus size={16} />
                <span>Schedule Follow-up</span>
              </Button>
            )}
          </>
        }
      />

      <FilterBar>
        <SearchBar
          value={search}
          onChange={(val) => {
            setSearch(val);
            resetPage();
          }}
          placeholder="Search purpose, notes, or response..."
        />
        <div className="filter-bar-item">
          <Select
            value={bucket}
            onChange={(e) => {
              setBucket(e.target.value);
              resetPage();
            }}
            placeholder="All Buckets"
            options={[
              { value: 'overdue', label: 'Overdue' },
              { value: 'today', label: 'Today' },
              { value: 'upcoming', label: 'Upcoming' },
              { value: 'pending', label: 'Pending' },
              { value: 'completed', label: 'Completed' },
            ]}
          />
        </div>
        <div className="filter-bar-item">
          <Select
            value={followUpType}
            onChange={(e) => {
              setFollowUpType(e.target.value);
              resetPage();
            }}
            placeholder="All Types"
            options={[
              { value: 'Quotation', label: 'Quotation Follow-up' },
              { value: 'General', label: 'Normal Follow-up' },
            ]}
          />
        </div>
        <div className="filter-bar-item">
          <Select
            value={priority}
            onChange={(e) => {
              setPriority(e.target.value);
              resetPage();
            }}
            placeholder="All Priorities"
            options={['Low', 'Medium', 'High']}
          />
        </div>
        {canViewAll && (
          <div className="filter-bar-item">
            <Select
              value={assignedTo}
              onChange={(e) => {
                setAssignedTo(e.target.value);
                resetPage();
              }}
              placeholder="All Employees"
              options={employees.map((emp) => ({ value: emp._id, label: emp.name }))}
            />
          </div>
        )}
      </FilterBar>

      <DataTable
        columns={columns}
        data={followUps}
        loading={loading}
        emptyTitle="No follow-ups found"
        emptyDescription="Schedule a follow-up or adjust your filters."
      />

      <Pagination
        page={page}
        totalPages={totalPages}
        total={total}
        onPageChange={setPage}
      />

      <FollowUpScheduleModal
        isOpen={scheduleModal.isOpen}
        onClose={scheduleModal.close}
        onSubmit={handleSchedule}
        saving={saving}
      />
      <FollowUpRecordModal
        isOpen={recordModal.isOpen}
        onClose={recordModal.close}
        followUp={recordModal.data}
        onSubmit={handleRecord}
        saving={saving}
      />
      <FollowUpDetailsModal
        isOpen={detailsModal.isOpen}
        onClose={detailsModal.close}
        followUp={detailsModal.data}
      />
      <FollowUpRescheduleModal
        isOpen={rescheduleModal.isOpen}
        onClose={rescheduleModal.close}
        followUp={rescheduleModal.data}
        onSubmit={handleReschedule}
        saving={saving}
      />
    </div>
  );
}

export default FollowUpsListPage;
