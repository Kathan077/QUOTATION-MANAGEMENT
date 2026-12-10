import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, Check, CheckCheck } from 'lucide-react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { followUpApi } from '../../api/followUpApi';
import { notificationApi } from '../../api/notificationApi';
import { ROUTES } from '../../config/routes';
import { useNotifications } from '../../context/NotificationContext';
import { formatDate } from '../../utils/formatDate';
import StatusBadge from '../common/StatusBadge';
import './ReminderBell.css';

export function ReminderBell() {
  const { summary, refreshSummary } = useNotifications();
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);

  const [isOpen, setIsOpen] = useState(false);
  const [popoverStyle, setPopoverStyle] = useState({});
  const [loading, setLoading] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [liveFollowUps, setLiveFollowUps] = useState([]);

  const badgeCount =
    (summary.unreadCount || 0) +
    (summary.overdueCount || 0) +
    (summary.dueTodayCount || 0);

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setPopoverStyle({
      top: `${rect.bottom + 10}px`,
      right: `${Math.max(12, window.innerWidth - rect.right)}px`,
    });
  }, []);

  const loadPopoverData = useCallback(async () => {
    setLoading(true);
    try {
      const [notifRes, fuDash] = await Promise.all([
        notificationApi.getNotifications({ limit: 8 }).catch(() => ({ data: [] })),
        followUpApi.getDashboard().catch(() => ({ overdue: [], today: [] })),
      ]);
      const notifList = Array.isArray(notifRes?.data)
        ? notifRes.data
        : notifRes?.data?.notifications || [];
      setNotifications(notifList);
      const combined = [
        ...(fuDash?.overdue || []).map((f) => ({ ...f, _badge: 'Overdue' })),
        ...(fuDash?.today || []).map((f) => ({ ...f, _badge: 'Due Today' })),
      ].slice(0, 6);
      setLiveFollowUps(combined);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return undefined;
    updatePosition();
    loadPopoverData();
    refreshSummary();

    const handleOutside = (e) => {
      if (
        triggerRef.current?.contains(e.target) ||
        popoverRef.current?.contains(e.target)
      ) {
        return;
      }
      setIsOpen(false);
    };

    const handleEscape = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };

    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEscape);
    window.addEventListener('resize', updatePosition);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEscape);
      window.removeEventListener('resize', updatePosition);
    };
  }, [isOpen, updatePosition, loadPopoverData, refreshSummary]);

  const handleMarkRead = async (id) => {
    await notificationApi.markAsRead(id).catch(() => {});
    await Promise.all([loadPopoverData(), refreshSummary()]);
  };

  const handleMarkAllRead = async () => {
    await notificationApi.markAllAsRead().catch(() => {});
    await Promise.all([loadPopoverData(), refreshSummary()]);
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={`reminder-bell-btn ${isOpen ? 'reminder-bell-btn-open' : ''}`}
        onClick={() => setIsOpen((prev) => !prev)}
        title={`Overdue: ${summary.overdueCount || 0} | Due Today: ${summary.dueTodayCount || 0} | Unread: ${summary.unreadCount || 0}`}
        aria-label="Notifications and reminders"
        aria-expanded={isOpen}
      >
        <Bell size={18} />
        {badgeCount > 0 && (
          <span className="reminder-bell-badge">{badgeCount > 99 ? '99+' : badgeCount}</span>
        )}
      </button>

      {isOpen &&
        createPortal(
          <div ref={popoverRef} className="reminder-popover" style={popoverStyle}>
            <div className="reminder-popover-head">
              <span className="reminder-popover-title">Reminders &amp; Notifications</span>
              {summary.unreadCount > 0 && (
                <button
                  type="button"
                  className="reminder-mark-all-btn"
                  onClick={handleMarkAllRead}
                >
                  <CheckCheck size={14} />
                  <span>Mark all read</span>
                </button>
              )}
            </div>

            <div className="reminder-summary-strip">
              <Link
                to={ROUTES.FOLLOW_UPS}
                onClick={() => setIsOpen(false)}
                className="reminder-stat-pill reminder-pill-danger"
              >
                <strong>{summary.overdueCount ?? 0}</strong>
                <span>Overdue</span>
              </Link>
              <Link
                to={ROUTES.FOLLOW_UPS}
                onClick={() => setIsOpen(false)}
                className="reminder-stat-pill reminder-pill-amber"
              >
                <strong>{summary.dueTodayCount ?? 0}</strong>
                <span>Due Today</span>
              </Link>
              <Link
                to={ROUTES.FOLLOW_UPS}
                onClick={() => setIsOpen(false)}
                className="reminder-stat-pill reminder-pill-blue"
              >
                <strong>{summary.upcomingCount ?? 0}</strong>
                <span>Upcoming</span>
              </Link>
            </div>

            <div className="reminder-popover-body">
              {loading ? (
                <p className="text-muted" style={{ fontSize: '0.82rem', textAlign: 'center', padding: '1rem 0' }}>
                  Loading reminders...
                </p>
              ) : !liveFollowUps.length && !notifications.length ? (
                <p className="text-muted" style={{ fontSize: '0.82rem', textAlign: 'center', padding: '1rem 0' }}>
                  All caught up! No pending reminders right now.
                </p>
              ) : (
                <>
                  {liveFollowUps.map((fu) => (
                    <div key={`fu-${fu._id}`} className="reminder-item">
                      <div className="reminder-item-top">
                        <span>{(fu.customerId || fu.customer)?.companyName || 'Follow-up'}</span>
                        <StatusBadge
                          status={fu._badge}
                          tone={fu._badge === 'Overdue' ? 'danger' : 'warning'}
                        />
                      </div>
                      <div className="reminder-item-msg">
                        {(fu.quotationId || fu.quotation)?.quotationNumber
                          ? `${(fu.quotationId || fu.quotation).quotationNumber} • `
                          : ''}
                        {fu.purpose}
                      </div>
                      <div className="reminder-item-actions">
                        <span className="text-muted">Due: {formatDate(fu.scheduledDate)}</span>
                        <Link
                          to={ROUTES.FOLLOW_UPS}
                          className="reminder-foot-link"
                          onClick={() => setIsOpen(false)}
                        >
                          Open &rarr;
                        </Link>
                      </div>
                    </div>
                  ))}

                  {notifications.map((n) => (
                    <div
                      key={`notif-${n._id}`}
                      className={`reminder-item ${!n.isRead ? 'reminder-item-unread' : ''}`}
                    >
                      <div className="reminder-item-top">
                        <span>{n.title}</span>
                        {!n.isRead && <StatusBadge status="New" tone="warning" />}
                      </div>
                      <div className="reminder-item-msg">{n.message}</div>
                      <div className="reminder-item-actions">
                        <span className="text-muted">{formatDate(n.createdAt)}</span>
                        {!n.isRead && (
                          <button
                            type="button"
                            className="reminder-mark-all-btn"
                            onClick={() => handleMarkRead(n._id)}
                          >
                            <Check size={13} />
                            <span>Mark read</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </>
              )}
            </div>

            <div className="reminder-popover-foot">
              <Link
                to={ROUTES.FOLLOW_UPS}
                className="reminder-foot-link"
                onClick={() => setIsOpen(false)}
              >
                Follow-up Board
              </Link>
              <Link
                to={ROUTES.NOTIFICATIONS}
                className="reminder-foot-link"
                onClick={() => setIsOpen(false)}
              >
                View All Alerts
              </Link>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

export default ReminderBell;
