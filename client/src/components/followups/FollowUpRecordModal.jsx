import { useEffect, useState } from 'react';
import { getApiErrorMessage } from '../../api/axiosInstance';
import { FOLLOW_UP_OUTCOME_STATUSES, LEAD_CATEGORIES, QUOTATION_STATUSES } from '../../config/constants';
import Button from '../common/Button';
import Input from '../common/Input';
import Modal from '../common/Modal';
import Select from '../common/Select';
import Textarea from '../common/Textarea';
import './FollowUpScheduleModal.css';
import './FollowUpRecordModal.css';

const todayIsoDate = () => new Date().toISOString().slice(0, 10);

export function FollowUpRecordModal({ isOpen, onClose, followUp, onSubmit, saving }) {
  const [followUpDate, setFollowUpDate] = useState(todayIsoDate());
  const [communicationNotes, setCommunicationNotes] = useState('');
  const [customerResponse, setCustomerResponse] = useState('');
  const [discussionDetails, setDiscussionDetails] = useState('');
  const [currentQuotationStatus, setCurrentQuotationStatus] = useState('');
  const [followUpStatus, setFollowUpStatus] = useState('Pending');
  const [quotationStatusRemarks, setQuotationStatusRemarks] = useState('');
  const [leadCategory, setLeadCategory] = useState('');
  const [leadCategoryReason, setLeadCategoryReason] = useState('');
  const [nextFollowUpDate, setNextFollowUpDate] = useState('');
  const [nextFollowUpPurpose, setNextFollowUpPurpose] = useState('');
  const [nextFollowUpPriority, setNextFollowUpPriority] = useState('Medium');
  const [additionalRemarks, setAdditionalRemarks] = useState('');
  const [error, setError] = useState('');

  const customerObj = followUp?.customerId || followUp?.customer;
  const quotationObj = followUp?.quotationId || followUp?.quotation;
  const leadObj = followUp?.leadId || followUp?.lead;

  useEffect(() => {
    if (isOpen) {
      setError('');
      setFollowUpDate(todayIsoDate());
      setCommunicationNotes('');
      setCustomerResponse('');
      setDiscussionDetails('');
      setCurrentQuotationStatus(quotationObj?.status || '');
      setFollowUpStatus(
        followUp?.status && followUp.status !== 'Overdue' ? followUp.status : 'Pending'
      );
      setQuotationStatusRemarks('');
      setLeadCategory('');
      setLeadCategoryReason('');
      setNextFollowUpDate('');
      setNextFollowUpPurpose('');
      setNextFollowUpPriority('Medium');
      setAdditionalRemarks('');
    }
  }, [isOpen, followUp, quotationObj?.status]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (communicationNotes.trim().length < 2) {
      setError('Communication notes are required (min 2 characters).');
      return;
    }
    if (!customerResponse.trim()) {
      setError('Customer response is required.');
      return;
    }

    const now = new Date();
    let resolvedFollowUpIso = now.toISOString();
    if (followUpDate && followUpDate !== todayIsoDate()) {
      const [y, m, d] = followUpDate.split('-').map(Number);
      if (y && m && d) {
        const combined = new Date(y, m - 1, d, now.getHours(), now.getMinutes(), now.getSeconds());
        resolvedFollowUpIso = combined.toISOString();
      }
    }

    const payload = {
      followUpDate: resolvedFollowUpIso,
      communicationNotes: communicationNotes.trim(),
      customerResponse: customerResponse.trim(),
      discussionDetails: discussionDetails.trim(),
      followUpStatus: followUpStatus || 'Pending',
      additionalRemarks: additionalRemarks.trim(),
    };

    if (currentQuotationStatus) {
      payload.currentQuotationStatus = currentQuotationStatus;
      if (quotationStatusRemarks.trim()) {
        payload.quotationStatusRemarks = quotationStatusRemarks.trim();
      }
    }
    if (leadCategory) {
      payload.leadCategory = leadCategory;
      if (leadCategoryReason.trim()) {
        payload.leadCategoryReason = leadCategoryReason.trim();
      }
    }
    if (nextFollowUpDate) {
      payload.nextFollowUpDate = nextFollowUpDate;
      payload.nextFollowUpPurpose = nextFollowUpPurpose.trim() || 'Follow-up call';
      payload.nextFollowUpPriority = nextFollowUpPriority;
    }

    try {
      await onSubmit(payload);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to record follow-up activity.'));
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title={`Record Follow-up Activity: ${customerObj?.companyName || ''}`}
    >
      <div
        className="mb-md"
        style={{
          padding: '0.7rem 0.95rem',
          borderRadius: '12px',
          backgroundColor: 'rgba(248, 250, 252, 0.85)',
          border: '1px solid var(--color-border)',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          gap: '0.65rem',
          fontSize: '0.8rem',
        }}
      >
        <div>
          <span className="text-muted">Customer: </span>
          <strong>{customerObj?.companyName || '—'}</strong>
        </div>
        <div>
          <span className="text-muted">Quotation: </span>
          <strong>{quotationObj?.quotationNumber || '—'}</strong>
        </div>
        <div>
          <span className="text-muted">Employee: </span>
          <strong>{followUp?.assignedTo?.name || '—'}</strong>
        </div>
      </div>

      {error && (
        <div
          className="mb-md"
          style={{
            padding: '0.6rem 0.85rem',
            borderRadius: '8px',
            backgroundColor: 'var(--color-danger-bg)',
            color: 'var(--color-danger)',
            fontSize: '0.84rem',
          }}
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="fu-modal-grid">
          <Input
            label="Follow-up Date"
            type="date"
            value={followUpDate}
            onChange={(e) => setFollowUpDate(e.target.value)}
            required
          />
          <Input
            label="Customer Response"
            placeholder="e.g., Requested 5% discount or asked to call next week"
            value={customerResponse}
            onChange={(e) => setCustomerResponse(e.target.value)}
            required
          />
          <div className="fu-modal-full">
            <Textarea
              label="Communication Notes"
              placeholder="Summary of call/meeting..."
              value={communicationNotes}
              onChange={(e) => setCommunicationNotes(e.target.value)}
              required
            />
          </div>
          <div className="fu-modal-full">
            <Textarea
              label="Discussion Details (Optional)"
              value={discussionDetails}
              onChange={(e) => setDiscussionDetails(e.target.value)}
            />
          </div>
          <Select
            label="Follow-up Status"
            value={followUpStatus}
            onChange={(e) => setFollowUpStatus(e.target.value)}
            options={FOLLOW_UP_OUTCOME_STATUSES}
          />
          <Select
            label="Update Quotation Status"
            value={currentQuotationStatus}
            onChange={(e) => {
              const val = e.target.value;
              setCurrentQuotationStatus(val);
              if (val === 'Under Negotiation') setFollowUpStatus('Negotiation');
              else if (val === 'On Hold') setFollowUpStatus('On Hold');
              else if (val === 'Lost') setFollowUpStatus('Lost');
              else if (val === 'Won') setFollowUpStatus('Won');
            }}
            placeholder="Keep unchanged"
            options={QUOTATION_STATUSES}
          />
          <Input
            label="Quotation Status Remarks"
            value={quotationStatusRemarks}
            onChange={(e) => setQuotationStatusRemarks(e.target.value)}
          />
          {leadObj && (
            <>
              <Select
                label="Update Lead Category"
                value={leadCategory}
                onChange={(e) => setLeadCategory(e.target.value)}
                placeholder="Keep unchanged"
                options={LEAD_CATEGORIES}
              />
              <Input
                label="Lead Category Reason"
                placeholder="e.g., No response -> Cold"
                value={leadCategoryReason}
                onChange={(e) => setLeadCategoryReason(e.target.value)}
              />
            </>
          )}
          <Input
            label="Next Follow-up Date (Optional)"
            type="date"
            value={nextFollowUpDate}
            onChange={(e) => setNextFollowUpDate(e.target.value)}
          />
          <Select
            label="Next Follow-up Priority"
            value={nextFollowUpPriority}
            onChange={(e) => setNextFollowUpPriority(e.target.value)}
            options={['Low', 'Medium', 'High']}
          />
          {nextFollowUpDate && (
            <div className="fu-modal-full">
              <Input
                label="Next Follow-up Purpose"
                placeholder="e.g., Confirm PO status"
                value={nextFollowUpPurpose}
                onChange={(e) => setNextFollowUpPurpose(e.target.value)}
              />
            </div>
          )}
          <div className="fu-modal-full">
            <Textarea
              label="Additional Remarks"
              value={additionalRemarks}
              onChange={(e) => setAdditionalRemarks(e.target.value)}
            />
          </div>
        </div>

        <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            Save Activity &amp; Complete
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default FollowUpRecordModal;
