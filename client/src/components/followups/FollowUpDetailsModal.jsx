import { FileText } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../../config/routes';
import { formatDate, formatDateTime } from '../../utils/formatDate';
import Button from '../common/Button';
import Modal from '../common/Modal';
import StatusBadge from '../common/StatusBadge';

export function FollowUpDetailsModal({ isOpen, onClose, followUp }) {
  if (!followUp) {
    return (
      <Modal isOpen={isOpen} onClose={onClose} size="lg" title="Follow-up Details">
        <div />
      </Modal>
    );
  }

  const customerObj = followUp.customerId || followUp.customer;
  const quotationObj = followUp.quotationId || followUp.quotation;
  const qtnId = quotationObj?._id || quotationObj;
  const isQuotation = Boolean(qtnId || followUp.followUpType === 'Quotation');
  const isClosed = ['Completed', 'Cancelled', 'Won', 'Lost', 'Quotation Sent'].includes(
    followUp.status
  );
  const outcome = followUp.outcome || {};
  const hasOutcome = Boolean(
    outcome.recordedAt ||
      outcome.customerResponse ||
      outcome.communicationNotes ||
      outcome.discussionDetails ||
      outcome.additionalRemarks
  );
  const reschedules = Array.isArray(followUp.rescheduleHistory)
    ? followUp.rescheduleHistory
    : [];

  const sectionCardStyle = {
    padding: '0.75rem 0.95rem',
    borderRadius: '10px',
    backgroundColor: 'rgba(248, 250, 252, 0.85)',
    border: '1px solid var(--color-border)',
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title={`Follow-up Details: ${customerObj?.companyName || ''}`}
      footer={
        <div className="flex items-center justify-end gap-sm">
          {qtnId && (
            <Link to={`${ROUTES.QUOTATIONS}/${qtnId}`} onClick={onClose}>
              <Button variant="secondary">
                <FileText size={15} />
                <span>Open Quotation</span>
              </Button>
            </Link>
          )}
          <Button onClick={onClose}>Close</Button>
        </div>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem', fontSize: '0.86rem' }}>
        <div
          style={{
            ...sectionCardStyle,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: '0.75rem',
          }}
        >
          <div>
            <div className="text-muted" style={{ fontSize: '0.74rem' }}>Customer</div>
            <div style={{ fontWeight: 700 }}>{customerObj?.companyName || '—'}</div>
          </div>
          <div>
            <div className="text-muted" style={{ fontSize: '0.74rem' }}>Type</div>
            <div style={{ marginTop: '0.15rem' }}>
              <StatusBadge
                status={isQuotation ? 'Quotation Follow-up' : 'Normal Follow-up'}
                tone={isQuotation ? 'info' : 'neutral'}
              />
            </div>
          </div>
          <div>
            <div className="text-muted" style={{ fontSize: '0.74rem' }}>Status</div>
            <div style={{ marginTop: '0.15rem', display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
              <StatusBadge
                status={followUp.isOverdue && !isClosed ? 'Overdue' : followUp.status}
              />
              {!isClosed && followUp.priority && (
                <StatusBadge status={followUp.priority} tone="neutral" />
              )}
            </div>
          </div>
          <div>
            <div className="text-muted" style={{ fontSize: '0.74rem' }}>Due Date</div>
            <div style={{ fontWeight: 600 }}>{formatDate(followUp.scheduledDate)}</div>
          </div>
          {quotationObj?.quotationNumber && (
            <div>
              <div className="text-muted" style={{ fontSize: '0.74rem' }}>Quotation</div>
              <div style={{ fontWeight: 600 }}>{quotationObj.quotationNumber}</div>
            </div>
          )}
          <div>
            <div className="text-muted" style={{ fontSize: '0.74rem' }}>Assigned To</div>
            <div style={{ fontWeight: 600 }}>{followUp.assignedTo?.name || '—'}</div>
          </div>
        </div>

        <div style={sectionCardStyle}>
          <div style={{ fontWeight: 700, marginBottom: '0.45rem', fontSize: '0.84rem' }}>
            Scheduled Details
          </div>
          {followUp.createdAt && (
            <div style={{ marginBottom: '0.35rem' }}>
              <span className="text-muted">Scheduled On: </span>
              <strong>{formatDateTime(followUp.createdAt)}</strong>
            </div>
          )}
          <div style={{ marginBottom: '0.35rem' }}>
            <span className="text-muted">Purpose: </span>
            <strong>{followUp.purpose || '—'}</strong>
          </div>
          <div>
            <span className="text-muted">Notes: </span>
            <span>{followUp.notes || '—'}</span>
          </div>
        </div>

        <div style={sectionCardStyle}>
          <div style={{ fontWeight: 700, marginBottom: '0.45rem', fontSize: '0.84rem' }}>
            Recorded Activity Details
          </div>
          {!hasOutcome ? (
            <div className="text-muted">No interaction activity recorded yet.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              {outcome.followUpDate && (
                <div>
                  <span className="text-muted">Interaction Date: </span>
                  <strong>{formatDate(outcome.followUpDate)}</strong>
                </div>
              )}
              {outcome.recordedAt && (
                <div>
                  <span className="text-muted">Recorded At: </span>
                  <strong>{formatDateTime(outcome.recordedAt, true)}</strong>
                </div>
              )}
              {outcome.customerResponse && (
                <div>
                  <span className="text-muted">Customer Response: </span>
                  <strong>{outcome.customerResponse}</strong>
                </div>
              )}
              {outcome.communicationNotes && (
                <div>
                  <span className="text-muted">Communication Notes: </span>
                  <span>{outcome.communicationNotes}</span>
                </div>
              )}
              {outcome.discussionDetails && (
                <div>
                  <span className="text-muted">Discussion Details: </span>
                  <span>{outcome.discussionDetails}</span>
                </div>
              )}
              {outcome.quotationStatusAtTime && (
                <div>
                  <span className="text-muted">Quotation Status at Time: </span>
                  <StatusBadge status={outcome.quotationStatusAtTime} />
                </div>
              )}
              {outcome.nextFollowUpDate && (
                <div>
                  <span className="text-muted">Next Follow-up Scheduled: </span>
                  <strong>{formatDate(outcome.nextFollowUpDate)}</strong>
                </div>
              )}
              {outcome.additionalRemarks && (
                <div>
                  <span className="text-muted">Additional Remarks: </span>
                  <span>{outcome.additionalRemarks}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {reschedules.length > 0 && (
          <div style={sectionCardStyle}>
            <div style={{ fontWeight: 700, marginBottom: '0.45rem', fontSize: '0.84rem' }}>
              Reschedule History ({reschedules.length})
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
              {reschedules.map((r, idx) => (
                <div key={idx} style={{ fontSize: '0.82rem' }}>
                  <strong>{formatDate(r.previousDate)}</strong> &rarr;{' '}
                  <strong>{formatDate(r.newDate)}</strong>
                  {r.reason ? <span className="text-muted"> ({r.reason})</span> : null}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

export default FollowUpDetailsModal;
