import { Link } from 'react-router-dom';
import { ROUTES } from '../../config/routes';
import { formatCurrency } from '../../utils/formatCurrency';
import { formatDate } from '../../utils/formatDate';
import Card from '../common/Card';
import StatusBadge from '../common/StatusBadge';
import './RecentQuotationsWidget.css';

export function RecentQuotationsWidget({ quotations = [] }) {
  return (
    <Card
      title="Recent Quotations"
      actions={
        <Link to={ROUTES.QUOTATIONS} className="text-muted" style={{ fontSize: '0.8rem', fontWeight: 600 }}>
          View All
        </Link>
      }
    >
      {quotations.length === 0 ? (
        <p className="widget-empty">No quotations created yet.</p>
      ) : (
        <div className="widget-list">
          {quotations.slice(0, 5).map((q) => (
            <div key={q._id} className="widget-item">
              <div>
                <div className="widget-item-title">
                  {q.quotationNumber || 'Quotation'} {q.revisionNumber ? `(${q.revisionNumber})` : ''}
                </div>
                <div className="widget-item-sub">
                  {q.customerSnapshot?.companyName || q.customer?.companyName || 'Customer'} &bull;{' '}
                  {formatDate(q.createdAt)}
                </div>
              </div>
              <div className="widget-item-right">
                <StatusBadge status={q.status || 'Draft'} />
                <span className="widget-item-amount">{formatCurrency(q.grandTotal)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

export default RecentQuotationsWidget;
