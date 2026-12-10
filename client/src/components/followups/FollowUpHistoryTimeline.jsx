import { formatDate } from '../../utils/formatDate';
import Card from '../common/Card';
import StatusBadge from '../common/StatusBadge';
import './FollowUpHistoryTimeline.css';

export function FollowUpHistoryTimeline({ followUps = [], title = 'Follow-up History' }) {
  return (
    <Card title={`${title} (${followUps.length})`} className="mt-md">
      {!followUps.length ? (
        <p className="text-muted" style={{ fontSize: '0.85rem' }}>
          No follow-up activities scheduled for this quotation yet.
        </p>
      ) : (
        <div className="fu-history-list">
          {followUps.map((fu) => (
            <div key={fu._id} className="fu-history-item">
              <div className="flex items-center justify-between gap-sm">
                <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>{fu.purpose}</div>
                <StatusBadge status={fu.isOverdue ? 'Overdue' : fu.status} />
              </div>

              <div className="text-muted" style={{ fontSize: '0.78rem', marginTop: '0.25rem' }}>
                Scheduled: {formatDate(fu.scheduledDate)}
                {fu.assignedTo?.name ? ` • ${fu.assignedTo.name}` : ''}
                {fu.completedAt ? ` • Completed: ${formatDate(fu.completedAt)}` : ''}
              </div>

              {fu.outcome?.customerResponse && (
                <div style={{ fontSize: '0.83rem', marginTop: '0.4rem' }}>
                  <strong>Response:</strong> {fu.outcome.customerResponse}
                </div>
              )}
              {fu.outcome?.communicationNotes && (
                <div className="text-muted" style={{ fontSize: '0.81rem', marginTop: '0.2rem' }}>
                  <strong>Notes:</strong> {fu.outcome.communicationNotes}
                </div>
              )}
              {fu.outcome?.discussionDetails && (
                <div className="text-muted" style={{ fontSize: '0.81rem', marginTop: '0.2rem' }}>
                  <strong>Discussion:</strong> {fu.outcome.discussionDetails}
                </div>
              )}
              {fu.outcome?.additionalRemarks && (
                <div className="text-muted" style={{ fontSize: '0.81rem', marginTop: '0.2rem' }}>
                  <strong>Remarks:</strong> {fu.outcome.additionalRemarks}
                </div>
              )}
              {fu.outcome?.quotationStatusChangedTo && (
                <div className="text-muted" style={{ fontSize: '0.78rem', marginTop: '0.25rem' }}>
                  Quotation status updated to <strong>{fu.outcome.quotationStatusChangedTo}</strong>
                </div>
              )}

              {Array.isArray(fu.rescheduleHistory) && fu.rescheduleHistory.length > 0 && (
                <div
                  style={{
                    marginTop: '0.45rem',
                    paddingTop: '0.4rem',
                    borderTop: '1px dashed rgba(15, 23, 42, 0.12)',
                    fontSize: '0.77rem',
                    color: 'var(--color-text-secondary)',
                  }}
                >
                  <strong>Reschedule History:</strong>
                  {fu.rescheduleHistory.map((r, idx) => (
                    <div key={r._id || idx} style={{ marginTop: '0.15rem' }}>
                      {formatDate(r.fromDate)} &rarr; {formatDate(r.toDate)}
                      {r.reason ? ` (${r.reason})` : ''}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

export default FollowUpHistoryTimeline;
