import { Link } from 'react-router-dom';
import { ROUTES } from '../../config/routes';
import { formatCurrency } from '../../utils/formatCurrency';
import { formatDate } from '../../utils/formatDate';
import Card from '../common/Card';
import StatusBadge from '../common/StatusBadge';
import './QuotationRevisionList.css';

export function QuotationRevisionList({ revisions = [], currentId }) {
  return (
    <Card title={`Revision History (${revisions.length})`} className="mb-md">
      {!revisions.length ? (
        <p className="text-muted" style={{ fontSize: '0.85rem' }}>
          No revisions recorded.
        </p>
      ) : (
        <div className="qtn-rev-list">
          {revisions.map((rev) => (
            <Link
              key={rev._id}
              to={`${ROUTES.QUOTATIONS}/${rev._id}`}
              className={`qtn-rev-item ${rev._id === currentId ? 'qtn-rev-current' : ''}`}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>
                  {rev.quotationNumber} ({rev.revisionNumber || 'R0'}){' '}
                  {rev.isLatestRevision && (
                    <span style={{ fontSize: '0.72rem', color: '#15803d', marginLeft: '0.35rem' }}>
                      &bull; Latest
                    </span>
                  )}
                </div>
                <div className="text-muted" style={{ fontSize: '0.76rem' }}>
                  {formatDate(rev.quotationDate || rev.createdAt)}
                  {rev.revisionNotes ? ` • ${rev.revisionNotes}` : ''}
                </div>
              </div>

              <div className="flex items-center gap-sm">
                <StatusBadge status={rev.status} />
                <span style={{ fontWeight: 700, fontSize: '0.85rem' }}>
                  {formatCurrency(rev.grandTotal)}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </Card>
  );
}

export default QuotationRevisionList;
