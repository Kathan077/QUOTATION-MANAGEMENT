import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Bell, CalendarCheck2, CalendarClock, Check, CheckCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getApiErrorMessage } from '../../api/axiosInstance';
import { notificationApi } from '../../api/notificationApi';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import EmptyState from '../../components/common/EmptyState';
import FilterBar from '../../components/common/FilterBar';
import Loader from '../../components/common/Loader';
import PageHeader from '../../components/common/PageHeader';
import Pagination from '../../components/common/Pagination';
import Select from '../../components/common/Select';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import { ROUTES } from '../../config/routes';
import { useNotifications } from '../../context/NotificationContext';
import { useToast } from '../../context/ToastContext';
import { usePagination } from '../../hooks/usePagination';
import { formatDate } from '../../utils/formatDate';
import './NotificationsPage.css';

export function NotificationsPage() {
  const { summary, refreshSummary } = useNotifications();
  const { showSuccess, showError } = useToast();
  const { page, limit, total, totalPages, setPage, setTotal, resetPage } = usePagination();

  const [unreadOnly, setUnreadOnly] = useState('');
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [markingAll, setMarkingAll] = useState(false);

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit };
      if (unreadOnly !== '') params.unreadOnly = unreadOnly;
      const res = await notificationApi.getNotifications(params);
      const list = Array.isArray(res?.data)
        ? res.data
        : res?.data?.notifications || [];
      setNotifications(list);
      setTotal(res.meta?.total ?? list.length);
    } catch (err) {
      showError(getApiErrorMessage(err, 'Failed to load reminders.'));
    } finally {
      setLoading(false);
    }
  }, [page, limit, unreadOnly, setTotal, showError]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const handleMarkRead = async (id) => {
    try {
      await notificationApi.markAsRead(id);
      await Promise.all([fetchNotifications(), refreshSummary()]);
    } catch (err) {
      showError(getApiErrorMessage(err, 'Unable to mark notification as read.'));
    }
  };

  const handleMarkAllRead = async () => {
    setMarkingAll(true);
    try {
      await notificationApi.markAllAsRead();
      showSuccess('All reminders marked as read.');
      await Promise.all([fetchNotifications(), refreshSummary()]);
    } catch (err) {
      showError(getApiErrorMessage(err, 'Unable to mark all as read.'));
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="In-Software Reminders & Notifications"
        subtitle="Internal follow-up reminders, overdue alerts, and lead assignment notifications"
        actions={
          <Button
            variant="secondary"
            loading={markingAll}
            onClick={handleMarkAllRead}
            disabled={!summary.unreadCount}
          >
            <CheckCheck size={16} />
            <span>Mark All Read</span>
          </Button>
        }
      />

      <div className="notif-stats-grid">
        <StatCard
          label="Unread Alerts"
          value={summary.unreadCount ?? 0}
          icon={Bell}
          tone="amber"
        />
        <StatCard
          label="Due Today"
          value={summary.dueTodayCount ?? 0}
          icon={CalendarCheck2}
          tone="blue"
        />
        <StatCard
          label="Overdue"
          value={summary.overdueCount ?? 0}
          icon={AlertTriangle}
          tone={summary.overdueCount > 0 ? 'red' : 'green'}
        />
        <StatCard
          label="Upcoming"
          value={summary.upcomingCount ?? 0}
          icon={CalendarClock}
          tone="green"
        />
      </div>

      <FilterBar>
        <div className="filter-bar-item" style={{ minWidth: '220px' }}>
          <Select
            value={unreadOnly}
            onChange={(e) => {
              setUnreadOnly(e.target.value);
              resetPage();
            }}
            placeholder="All Notifications"
            options={[
              { value: 'true', label: 'Unread Only' },
              { value: 'false', label: 'All (Read & Unread)' },
            ]}
          />
        </div>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: '0.5rem' }}>
          <Link to={ROUTES.FOLLOW_UPS}>
            <Button variant="secondary" size="sm">
              Open Follow-up Board
            </Button>
          </Link>
        </div>
      </FilterBar>

      {loading ? (
        <Loader text="Loading reminders..." />
      ) : !notifications.length ? (
        <Card>
          <EmptyState
            title="No notifications"
            description="You're all caught up on follow-up reminders and alerts."
          />
        </Card>
      ) : (
        <div className="notif-list">
          {notifications.map((n) => (
            <div
              key={n._id}
              className={`notif-item ${!n.isRead ? 'notif-item-unread' : ''}`}
            >
              <div>
                <div className="flex items-center gap-sm">
                  <strong style={{ fontSize: '0.92rem' }}>{n.title}</strong>
                  <StatusBadge
                    status={n.isRead ? 'Read' : 'Unread'}
                    tone={n.isRead ? 'neutral' : 'warning'}
                  />
                </div>
                <div style={{ fontSize: '0.84rem', marginTop: '0.25rem' }}>{n.message}</div>
                <div className="text-muted" style={{ fontSize: '0.75rem', marginTop: '0.25rem' }}>
                  {formatDate(n.createdAt)}
                </div>
              </div>

              <div className="flex items-center gap-sm">
                {n.relatedQuotation && (
                  <Link to={`${ROUTES.QUOTATIONS}/${n.relatedQuotation}`}>
                    <Button variant="secondary" size="sm">
                      View Quotation
                    </Button>
                  </Link>
                )}
                {!n.isRead && (
                  <Button size="sm" onClick={() => handleMarkRead(n._id)}>
                    <Check size={14} />
                    <span>Mark Read</span>
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Pagination
        page={page}
        totalPages={totalPages}
        total={total}
        onPageChange={setPage}
      />
    </div>
  );
}

export default NotificationsPage;
