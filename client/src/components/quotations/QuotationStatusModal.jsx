import { useEffect, useState } from 'react';
import { getApiErrorMessage } from '../../api/axiosInstance';
import { QUOTATION_STATUSES } from '../../config/constants';
import Button from '../common/Button';
import Modal from '../common/Modal';
import Select from '../common/Select';
import Textarea from '../common/Textarea';
import './QuotationStatusModal.css';

export function QuotationStatusModal({ isOpen, onClose, quotation, onSubmit, saving }) {
  const [status, setStatus] = useState('Sent');
  const [remarks, setRemarks] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setError('');
      setStatus(quotation?.status || 'Sent');
      setRemarks('');
    }
  }, [isOpen, quotation]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await onSubmit(status, remarks.trim());
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to update quotation status.'));
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Update Status: ${quotation?.quotationNumber || ''}`}
    >
      {error && (
        <div
          style={{
            padding: '0.6rem 0.85rem',
            marginBottom: '1rem',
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
        <Select
          label="Quotation Status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          options={QUOTATION_STATUSES}
          required
        />

        <Textarea
          label="Status Remarks (Optional)"
          placeholder="e.g., Customer accepted pricing or requested revision"
          value={remarks}
          onChange={(e) => setRemarks(e.target.value)}
        />

        <div style={{ marginTop: '1.25rem', display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            Update Status
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default QuotationStatusModal;
