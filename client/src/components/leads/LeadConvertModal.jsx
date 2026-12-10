import { useEffect, useState } from 'react';
import { getApiErrorMessage } from '../../api/axiosInstance';
import Button from '../common/Button';
import Input from '../common/Input';
import Modal from '../common/Modal';
import Select from '../common/Select';
import Textarea from '../common/Textarea';
import './LeadConvertModal.css';

export function LeadConvertModal({ isOpen, onClose, lead, employees = [], onSubmit, saving }) {
  const [gstin, setGstin] = useState('');
  const [pan, setPan] = useState('');
  const [industry, setIndustry] = useState('');
  const [businessType, setBusinessType] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [additionalInfo, setAdditionalInfo] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setError('');
      setGstin('');
      setPan('');
      setIndustry('');
      setBusinessType('');
      setAssignedTo(lead?.assignedTo?._id || lead?.assignedTo || '');
      setAdditionalInfo(lead?.notes || '');
    }
  }, [isOpen, lead]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await onSubmit({
        assignedTo: assignedTo || null,
        additionalInfo: additionalInfo.trim(),
        businessDetails: {
          gstin: gstin.trim().toUpperCase(),
          pan: pan.trim().toUpperCase(),
          industry: industry.trim(),
          businessType: businessType.trim(),
        },
      });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to convert lead to customer.'));
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title={`Convert Lead to Customer: ${lead?.companyName || ''}`}
    >
      <p className="text-muted mb-md" style={{ fontSize: '0.86rem' }}>
        This will create a permanent Customer record (<strong>CUST-xxxx</strong>) using the lead&apos;s
        contact details and mark this lead as <strong>Converted</strong>.
      </p>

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
        <div className="lead-convert-grid">
          <Input
            label="GSTIN (Optional)"
            name="gstin"
            value={gstin}
            onChange={(e) => setGstin(e.target.value.toUpperCase())}
          />
          <Input
            label="PAN (Optional)"
            name="pan"
            value={pan}
            onChange={(e) => setPan(e.target.value.toUpperCase())}
          />
          <Input
            label="Industry"
            name="industry"
            value={industry}
            onChange={(e) => setIndustry(e.target.value)}
          />
          <Input
            label="Business Type"
            name="businessType"
            value={businessType}
            onChange={(e) => setBusinessType(e.target.value)}
          />
          <div style={{ gridColumn: '1 / -1' }}>
            <Select
              label="Assigned Employee"
              name="assignedTo"
              value={assignedTo}
              onChange={(e) => setAssignedTo(e.target.value)}
              placeholder="Unassigned"
              options={employees.map((emp) => ({
                value: emp._id,
                label: emp.name,
              }))}
            />
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            <Textarea
              label="Additional Customer Info"
              name="additionalInfo"
              value={additionalInfo}
              onChange={(e) => setAdditionalInfo(e.target.value)}
            />
          </div>
        </div>

        <div style={{ marginTop: '1.25rem', display: 'flex', justifyContent: 'flex-end', gap: '0.65rem' }}>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            Convert to Customer
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default LeadConvertModal;
