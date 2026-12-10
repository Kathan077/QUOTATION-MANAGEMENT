import { useEffect, useMemo, useState } from 'react';
import { getApiErrorMessage } from '../../api/axiosInstance';
import { customerApi } from '../../api/customerApi';
import { quotationApi } from '../../api/quotationApi';
import { userApi } from '../../api/userApi';
import Button from '../common/Button';
import Input from '../common/Input';
import Modal from '../common/Modal';
import Select from '../common/Select';
import Textarea from '../common/Textarea';
import './FollowUpScheduleModal.css';

const defaultTomorrow = () =>
  new Date(Date.now() + 86400000).toISOString().slice(0, 10);

export function FollowUpScheduleModal({
  isOpen,
  onClose,
  onSubmit,
  saving,
  initialCustomerId = '',
  initialQuotationId = '',
}) {
  const [customers, setCustomers] = useState([]);
  const [quotations, setQuotations] = useState([]);
  const [employees, setEmployees] = useState([]);

  const [customerId, setCustomerId] = useState(initialCustomerId);
  const [quotationId, setQuotationId] = useState(initialQuotationId);
  const [assignedTo, setAssignedTo] = useState('');
  const [scheduledDate, setScheduledDate] = useState(defaultTomorrow());
  const [priority, setPriority] = useState('Medium');
  const [purpose, setPurpose] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setCustomerId(initialCustomerId);
    setQuotationId(initialQuotationId);
    setAssignedTo('');
    setScheduledDate(defaultTomorrow());
    setPriority('Medium');
    setPurpose('');
    setNotes('');

    Promise.all([
      customerApi.getCustomers({ isActive: true, limit: 100 }),
      quotationApi.getQuotations({ latestOnly: true, limit: 100 }),
      userApi.getAssignableEmployees(),
    ])
      .then(([cRes, qRes, empList]) => {
        setCustomers(cRes.data || []);
        setQuotations(qRes.data || []);
        setEmployees(Array.isArray(empList) ? empList : []);
      })
      .catch(() => {});
  }, [isOpen, initialCustomerId, initialQuotationId]);

  const filteredQuotations = useMemo(() => {
    if (!customerId) return quotations;
    return quotations.filter(
      (q) =>
        (q.customerId?._id || q.customerId || q.customer?._id || q.customer) ===
        customerId
    );
  }, [quotations, customerId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!customerId) {
      setError('Please select a customer.');
      return;
    }
    if (!scheduledDate) {
      setError('Scheduled date is required.');
      return;
    }
    if (purpose.trim().length < 2) {
      setError('Please enter the follow-up purpose.');
      return;
    }

    try {
      await onSubmit({
        customerId,
        quotationId: quotationId || null,
        followUpType: quotationId ? 'Quotation' : 'General',
        assignedTo: assignedTo || null,
        scheduledDate,
        priority,
        purpose: purpose.trim(),
        notes: notes.trim(),
      });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to schedule follow-up.'));
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="lg" title="Schedule Follow-up">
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
          <Select
            label="Customer"
            value={customerId}
            disabled={Boolean(initialCustomerId)}
            onChange={(e) => {
              setCustomerId(e.target.value);
              setQuotationId('');
            }}
            placeholder="Select customer..."
            required
            options={customers.map((c) => ({
              value: c._id,
              label: `${c.companyName} (${c.customerCode})`,
            }))}
          />
          <Select
            label="Linked Quotation (Optional)"
            value={quotationId}
            disabled={Boolean(initialQuotationId)}
            onChange={(e) => setQuotationId(e.target.value)}
            placeholder="None (Normal Follow-up)"
            options={filteredQuotations.map((q) => ({
              value: q._id,
              label: `${q.quotationNumber} (${q.revisionNumber || 'R0'})`,
            }))}
          />
          <Input
            label="Follow-up Date"
            type="date"
            value={scheduledDate}
            onChange={(e) => setScheduledDate(e.target.value)}
            required
          />
          <Select
            label="Priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
            options={['Low', 'Medium', 'High']}
          />
          <div className="fu-modal-full">
            <Select
              label="Assign To Employee"
              value={assignedTo}
              onChange={(e) => setAssignedTo(e.target.value)}
              placeholder="Current User / Default"
              options={employees.map((emp) => ({
                value: emp._id,
                label: emp.name,
              }))}
            />
          </div>
          <div className="fu-modal-full">
            <Input
              label="Purpose"
              placeholder="e.g., Discuss revised pricing and delivery schedule"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              required
            />
          </div>
          <div className="fu-modal-full">
            <Textarea
              label="Notes (Optional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>

        <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            Schedule Follow-up
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default FollowUpScheduleModal;
