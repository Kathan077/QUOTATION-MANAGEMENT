import { Link } from 'react-router-dom';
import { ROUTES } from '../../config/routes';
import { formatDate } from '../../utils/formatDate';
import Card from '../common/Card';
import StatusBadge from '../common/StatusBadge';
import './RecentQuotationsWidget.css';

export function FollowUpAlertPanel({ overdue = [], upcoming = [] }) {
  const combined = [
    ...overdue.map((f) => ({ ...f, _toneStatus: 'Overdue' })),
    ...upcoming.map((f) => ({ ...f, _toneStatus: f.status || 'Pending' })),
  ].slice(0, 5);

  return (
    <Card
      title="Follow-up Alerts"
      actions={
        <Link to={ROUTES.FOLLOW_UPS} className="text-muted" style={{ fontSize: '0.8rem', fontWeight: 600 }}>
          Open Board
        </Link>
      }
    >
      {combined.length === 0 ? (
        <p className="widget-empty">No overdue or upcoming follow-ups right now.</p>
      ) : (
        <div className="widget-list">
          {combined.map((item) => (
            <div key={item._id} className="widget-item">
              <div>
                <div className="widget-item-title">
                  {(item.customerId || item.customer)?.companyName || item.purpose || 'Customer Follow-up'}
                </div>
                <div className="widget-item-sub">
                  {(item.quotationId || item.quotation)?.quotationNumber
                    ? `${(item.quotationId || item.quotation).quotationNumber} • `
                    : ''}
                  Due: {formatDate(item.nextFollowUpDate || item.scheduledDate)}
                </div>
              </div>
              <div className="widget-item-right">
                <StatusBadge status={item._toneStatus} />
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

export default FollowUpAlertPanel;
