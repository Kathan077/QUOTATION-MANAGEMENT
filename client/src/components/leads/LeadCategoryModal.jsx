import { useEffect, useState } from 'react';
import { getApiErrorMessage } from '../../api/axiosInstance';
import { LEAD_CATEGORIES } from '../../config/constants';
import Button from '../common/Button';
import Modal from '../common/Modal';
import Select from '../common/Select';
import Textarea from '../common/Textarea';
import './LeadCategoryModal.css';

export function LeadCategoryModal({ isOpen, onClose, lead, onSubmit, saving }) {
  const [category, setCategory] = useState('New');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setError('');
      setCategory(lead?.category || 'New');
      setReason('');
    }
  }, [isOpen, lead]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await onSubmit(category, reason.trim());
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to update lead category.'));
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Update Category: ${lead?.companyName || ''}`}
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
          label="Lead Category"
          name="category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          options={LEAD_CATEGORIES}
          required
        />

        <Textarea
          label="Reason / Remarks (Optional)"
          name="reason"
          placeholder="e.g., Customer requested revised quote or no response after 3 calls"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />

        <div style={{ marginTop: '1.25rem', display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            Update Category
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default LeadCategoryModal;
