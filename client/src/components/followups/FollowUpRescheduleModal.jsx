import { useEffect, useState } from 'react';
import { getApiErrorMessage } from '../../api/axiosInstance';
import Button from '../common/Button';
import Input from '../common/Input';
import Modal from '../common/Modal';
import Textarea from '../common/Textarea';
import './FollowUpRescheduleModal.css';

export function FollowUpRescheduleModal({ isOpen, onClose, followUp, onSubmit, saving }) {
  const [newDate, setNewDate] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setError('');
      setNewDate(new Date(Date.now() + 86400000).toISOString().slice(0, 10));
      setReason('');
    }
  }, [isOpen, followUp]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!newDate) {
      setError('Please select a new date.');
      return;
    }
    try {
      await onSubmit({ newDate, reason: reason.trim() });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to reschedule follow-up.'));
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Reschedule Follow-up: ${(followUp?.customerId || followUp?.customer)?.companyName || ''}`}
    >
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
        <Input
          label="New Follow-up Date"
          type="date"
          value={newDate}
          onChange={(e) => setNewDate(e.target.value)}
          required
        />
        <Textarea
          label="Reason for Rescheduling (Optional)"
          placeholder="e.g., Contact person out of station"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            Save New Date
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default FollowUpRescheduleModal;
