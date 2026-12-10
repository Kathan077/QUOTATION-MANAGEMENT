import { formatDate } from '../../utils/formatDate';
import Card from '../common/Card';
import StatusBadge from '../common/StatusBadge';
import './LeadTimeline.css';

export function LeadTimeline({ history = [] }) {
  return (
    <Card title="Category Change History">
      {!history.length ? (
        <p className="text-muted" style={{ fontSize: '0.86rem' }}>
          No category transitions recorded yet.
        </p>
      ) : (
        <div className="lead-timeline">
          {[...history].reverse().map((item, idx) => (
            <div key={item._id || idx} className="lead-timeline-item">
              <div>
                <div className="flex items-center gap-sm">
                  {item.fromCategory && (
                    <>
                      <StatusBadge status={item.fromCategory} />
                      <span className="text-muted">&rarr;</span>
                    </>
                  )}
                  <StatusBadge status={item.toCategory || item.category} />
                </div>
                {item.reason && <div className="lead-timeline-reason">{item.reason}</div>}
              </div>
              <div className="lead-timeline-meta">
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

export default LeadTimeline;
