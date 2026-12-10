import { formatDate } from '../../utils/formatDate';
import Card from '../common/Card';
import StatusBadge from '../common/StatusBadge';
import './QuotationActivityTimeline.css';

export function QuotationActivityTimeline({ statusHistory = [] }) {
  return (
    <Card title="Status Change History">
      {!statusHistory.length ? (
        <p className="text-muted" style={{ fontSize: '0.85rem' }}>
          No status transitions recorded yet.
        </p>
      ) : (
        <div className="qtn-timeline">
          {[...statusHistory].reverse().map((item, idx) => (
            <div key={item._id || idx} className="qtn-timeline-item">
              <div>
                <div className="flex items-center gap-sm">
                  {item.fromStatus && (
                    <>
                      <StatusBadge status={item.fromStatus} />
                      <span className="text-muted">&rarr;</span>
                    </>
                  )}
                  <StatusBadge status={item.toStatus || item.status} />
                </div>
                {item.remarks && (
                  <div className="text-muted" style={{ fontSize: '0.8rem', marginTop: '0.25rem' }}>
                    {item.remarks}
                  </div>
                )}
              </div>
              <div className="text-muted" style={{ fontSize: '0.76rem', textAlign: 'right' }}>
                <div>{item.changedBy?.name || 'System'}</div>
                <div>{formatDate(item.changedAt || item.createdAt)}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

export default QuotationActivityTimeline;
