import { CalendarClock, CheckCircle2, Eye, FileText } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../../config/routes';
import { formatDate } from '../../utils/formatDate';
import Button from '../common/Button';
import StatusBadge from '../common/StatusBadge';
import './FollowUpTaskCard.css';

const PRIORITY_TONE = {
  High: 'danger',
  Medium: 'warning',
  Low: 'neutral',
};

export function FollowUpTaskCard({
  followUp,
  canRecord = false,
  canReschedule = false,
  onRecord,
  onReschedule,
  onViewDetails,
}) {
  const isClosed = ['Completed', 'Cancelled', 'Won', 'Lost', 'Quotation Sent'].includes(
    followUp.status
  );
  const isCompleted = isClosed;
  const isOverdue = followUp.isOverdue || followUp.status === 'Overdue';
  const customerObj = followUp.customerId || followUp.customer;
  const quotationObj = followUp.quotationId || followUp.quotation;
  const qtnId = quotationObj?._id || quotationObj;

  const quotationStatus = quotationObj?.status || followUp.outcome?.quotationStatusAtTime;
  const closedOutcomeBadge =
    isClosed && quotationStatus === 'Won' && followUp.status !== 'Won'
      ? 'Won'
      : isClosed && quotationStatus === 'Lost' && followUp.status !== 'Lost'
      ? 'Lost'
      : null;

  return (
    <div className={`fu-task-card ${isOverdue && !isCompleted ? 'fu-task-overdue' : ''}`}>
      <div className="fu-task-main">
        <div className="fu-task-head">
          <span className="fu-task-title">
            {customerObj?.companyName || 'Customer Follow-up'}
          </span>
          {(qtnId || followUp.followUpType === 'Quotation') && (
            <StatusBadge status="Quotation Follow-up" tone="info" />
          )}
          <StatusBadge status={isOverdue && !isCompleted ? 'Overdue' : followUp.status} />
          {closedOutcomeBadge && (
            <StatusBadge
              status={closedOutcomeBadge}
              tone={closedOutcomeBadge === 'Won' ? 'success' : 'danger'}
            />
          )}
          {!isClosed && followUp.priority && (
            <StatusBadge
              status={followUp.priority}
              tone={PRIORITY_TONE[followUp.priority] || 'neutral'}
            />
          )}
        </div>

        <div className="fu-task-meta">
          <span>
            Due: <strong>{formatDate(followUp.scheduledDate)}</strong>
          </span>
          {quotationObj?.quotationNumber && (
            <span>
              Quotation: <strong>{quotationObj.quotationNumber}</strong>
            </span>
          )}
          {followUp.assignedTo?.name && (
            <span>
              Assigned: <strong>{followUp.assignedTo.name}</strong>
            </span>
          )}
        </div>

        <div className="fu-task-purpose">{followUp.purpose}</div>

        {followUp.outcome?.customerResponse && (
          <div className="text-muted" style={{ fontSize: '0.78rem', marginTop: '0.25rem' }}>
            Outcome: {followUp.outcome.customerResponse}
          </div>
        )}
      </div>

      <div className="fu-task-actions">
        {onViewDetails && (
          <Button variant="secondary" size="sm" onClick={() => onViewDetails(followUp)}>
            <Eye size={14} />
            <span>View Details</span>
          </Button>
        )}

        {qtnId && (
          <Link to={`${ROUTES.QUOTATIONS}/${qtnId}`}>
            <Button variant="secondary" size="sm">
              <FileText size={14} />
              <span>Quotation</span>
            </Button>
          </Link>
        )}

        {!isCompleted && canReschedule && (
          <Button variant="secondary" size="sm" onClick={() => onReschedule(followUp)}>
            <CalendarClock size={14} />
            <span>Reschedule</span>
          </Button>
        )}

        {!isCompleted && canRecord && (
          <Button size="sm" onClick={() => onRecord(followUp)}>
            <CheckCircle2 size={14} />
            <span>Record Activity</span>
          </Button>
        )}
      </div>
    </div>
  );
}

export default FollowUpTaskCard;
