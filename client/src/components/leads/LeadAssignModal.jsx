import { useEffect, useState } from 'react';
import { getApiErrorMessage } from '../../api/axiosInstance';
import Button from '../common/Button';
import Modal from '../common/Modal';
import Select from '../common/Select';
import './LeadAssignModal.css';

export function LeadAssignModal({ isOpen, onClose, lead, employees = [], onSubmit, saving }) {
  const [assignedTo, setAssignedTo] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setError('');
      setAssignedTo(lead?.assignedTo?._id || lead?.assignedTo || '');
    }
  }, [isOpen, lead]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!assignedTo) {
      setError('Please select an employee.');
      return;
    }
    try {
      await onSubmit(assignedTo);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to assign lead.'));
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Assign Lead: ${lead?.companyName || ''}`}>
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
          label="Assign To Employee"
          name="assignedTo"
          value={assignedTo}
          onChange={(e) => setAssignedTo(e.target.value)}
          placeholder="Select an employee..."
          required
          options={employees.map((emp) => ({
            value: emp._id,
            label: `${emp.name}${emp.designation ? ` (${emp.designation})` : ''}`,
          }))}
        />

        <div style={{ marginTop: '1.25rem', display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            Assign Lead
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default LeadAssignModal;
