import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CalendarCheck2,
  CalendarClock,
  CheckCircle2,
  List,
  Plus,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { getApiErrorMessage } from '../../api/axiosInstance';
import { followUpApi } from '../../api/followUpApi';
import { userApi } from '../../api/userApi';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import EmptyState from '../../components/common/EmptyState';
import FilterBar from '../../components/common/FilterBar';
import Loader from '../../components/common/Loader';
import PageHeader from '../../components/common/PageHeader';
import Select from '../../components/common/Select';
import StatCard from '../../components/common/StatCard';
import Tabs from '../../components/common/Tabs';
import FollowUpDetailsModal from '../../components/followups/FollowUpDetailsModal';
import FollowUpRecordModal from '../../components/followups/FollowUpRecordModal';
import FollowUpRescheduleModal from '../../components/followups/FollowUpRescheduleModal';
import FollowUpScheduleModal from '../../components/followups/FollowUpScheduleModal';
import FollowUpTaskCard from '../../components/followups/FollowUpTaskCard';
import OverdueAlertBanner from '../../components/followups/OverdueAlertBanner';
import { PERMISSIONS } from '../../config/permissions';
import { ROUTES } from '../../config/routes';
import { useNotifications } from '../../context/NotificationContext';
import { useToast } from '../../context/ToastContext';
import { useModal } from '../../hooks/useModal';
import { usePermission } from '../../hooks/usePermission';
import './FollowUpDashboardPage.css';

export function FollowUpDashboardPage() {
  const { can } = usePermission();
  const { showSuccess, showError } = useToast();
  const { refreshSummary } = useNotifications();

  const scheduleModal = useModal();
  const recordModal = useModal();
  const rescheduleModal = useModal();
  const detailsModal = useModal();

  const [dashboard, setDashboard] = useState(null);
  const [pendingList, setPendingList] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [assignedTo, setAssignedTo] = useState('');
  const [activeTab, setActiveTab] = useState('today');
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

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const params = assignedTo ? { assignedTo } : {};
      const [data, pendingRes] = await Promise.all([
        followUpApi.getDashboard(params),
        followUpApi.getFollowUps({ ...params, bucket: 'pending', limit: 50 }),
      ]);
      setDashboard(data);
      setPendingList(pendingRes?.data || []);
    } catch (err) {
      showError(getApiErrorMessage(err, 'Failed to load follow-up dashboard.'));
    } finally {
      setLoading(false);
    }
  }, [assignedTo, showError]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const handleSchedule = async (payload) => {
    setSaving(true);
    try {
      await followUpApi.scheduleFollowUp(payload);
      showSuccess('Follow-up scheduled successfully.');
      scheduleModal.close();
      await Promise.all([fetchDashboard(), refreshSummary()]);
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
      await Promise.all([fetchDashboard(), refreshSummary()]);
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
      await Promise.all([fetchDashboard(), refreshSummary()]);
    } finally {
      setSaving(false);
    }
  };

  const counts = dashboard?.counts || {};
  const bucketMap = {
    overdue: dashboard?.overdue || [],
    today: dashboard?.today || [],
    upcoming: dashboard?.upcoming || [],
    pending: pendingList,
    completed: dashboard?.recentlyCompleted || [],
  };
  const currentList = bucketMap[activeTab] || [];

  const tabs = [
    { id: 'today', label: `Today's (${counts.todayCount ?? 0})`, icon: CalendarCheck2 },
    { id: 'overdue', label: `Overdue (${counts.overdueCount ?? 0})`, icon: AlertTriangle },
    { id: 'upcoming', label: `Upcoming (${counts.upcomingCount ?? 0})`, icon: CalendarClock },
    { id: 'pending', label: `Pending (${counts.pendingCount ?? 0})`, icon: List },
    { id: 'completed', label: `Completed (${counts.completedCount ?? 0})`, icon: CheckCircle2 },
  ];

  return (
    <div>
      <PageHeader
        title="Follow-up Dashboard"
        subtitle="Track today's calls, overdue alerts, upcoming schedules, and customer responses"
        actions={
          <>
            <Link to={ROUTES.FOLLOW_UPS_LIST}>
              <Button variant="secondary">
                <List size={15} />
                <span>All Follow-ups</span>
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

      {canViewAll && (
        <FilterBar>
          <div className="filter-bar-item" style={{ minWidth: '240px' }}>
            <Select
              label="Monitor Employee"
              value={assignedTo}
              onChange={(e) => setAssignedTo(e.target.value)}
              placeholder="All Team Members"
              options={employees.map((emp) => ({ value: emp._id, label: emp.name }))}
            />
          </div>
        </FilterBar>
      )}

      {loading ? (
        <Loader text="Loading follow-up board..." />
      ) : (
        <>
          <OverdueAlertBanner
            count={counts.overdueCount || 0}
            onViewOverdue={() => setActiveTab('overdue')}
          />

          <div className="fu-stats-grid">
            <StatCard
              label="Overdue"
              value={counts.overdueCount ?? 0}
              meta="Requires immediate action"
              icon={AlertTriangle}
              tone="red"
            />
            <StatCard
              label="Due Today"
              value={counts.todayCount ?? 0}
              meta="Scheduled for today"
              icon={CalendarCheck2}
              tone="amber"
            />
            <StatCard
              label="Upcoming (14d)"
              value={counts.upcomingCount ?? 0}
              meta={`${counts.pendingCount ?? 0} total pending`}
              icon={CalendarClock}
              tone="blue"
            />
            <StatCard
              label="Completed"
              value={counts.completedCount ?? 0}
              meta="Logged interactions"
              icon={CheckCircle2}
              tone="green"
            />
          </div>

          <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

          {!currentList.length ? (
            <Card>
              <EmptyState
                title="No follow-ups in this bucket"
                description="Schedule a new follow-up or switch tabs to review other activities."
              />
            </Card>
          ) : (
            <div className="fu-task-list">
              {currentList.map((item) => (
                <FollowUpTaskCard
                  key={item._id}
                  followUp={item}
                  canRecord={canRecord}
                  canReschedule={canReschedule}
                  onRecord={(fu) => recordModal.open(fu)}
                  onReschedule={(fu) => rescheduleModal.open(fu)}
                  onViewDetails={(fu) => detailsModal.open(fu)}
                />
              ))}
            </div>
          )}
        </>
      )}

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

export default FollowUpDashboardPage;
