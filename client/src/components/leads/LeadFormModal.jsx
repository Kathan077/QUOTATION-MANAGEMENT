import { useEffect, useState } from 'react';
import { getApiErrorMessage } from '../../api/axiosInstance';
import { LEAD_CATEGORIES } from '../../config/constants';
import Button from '../common/Button';
import Input from '../common/Input';
import Modal from '../common/Modal';
import Select from '../common/Select';
import Textarea from '../common/Textarea';
import './LeadFormModal.css';

const buildInitialForm = (lead) => ({
  companyName: lead?.companyName || '',
  contactPersonName: lead?.contactPersonName || '',
  mobile: lead?.mobile || '',
  alternateMobile: lead?.alternateMobile || '',
  email: lead?.email || '',
  source: lead?.source || '',
  estimatedValue: lead?.estimatedValue ?? 0,
  category: lead?.category || 'New',
  assignedTo: lead?.assignedTo?._id || lead?.assignedTo || '',
  requirementSummary: lead?.requirementSummary || '',
  notes: lead?.notes || '',
  address: {
    line1: lead?.address?.line1 || '',
    city: lead?.address?.city || '',
    state: lead?.address?.state || '',
    pincode: lead?.address?.pincode || '',
    country: lead?.address?.country || 'India',
  },
});

export function LeadFormModal({
  isOpen,
  onClose,
  lead,
  employees = [],
  onSubmit,
  saving,
}) {
  const isEdit = Boolean(lead?._id);
  const [form, setForm] = useState(() => buildInitialForm(lead));
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setError('');
      setForm(buildInitialForm(lead));
    }
  }, [isOpen, lead]);

  const handleField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleAddress = (key, value) => {
    setForm((prev) => ({
      ...prev,
      address: { ...prev.address, [key]: value },
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.companyName.trim().length < 2) {
      setError('Company name must be at least 2 characters.');
      return;
    }
    if (form.contactPersonName.trim().length < 2) {
      setError('Contact person name must be at least 2 characters.');
      return;
    }
    if (form.mobile.trim().length < 6) {
      setError('Valid mobile number is required.');
      return;
    }

    const payload = {
      companyName: form.companyName.trim(),
      contactPersonName: form.contactPersonName.trim(),
      mobile: form.mobile.trim(),
      alternateMobile: form.alternateMobile.trim(),
      email: form.email.trim(),
      source: form.source.trim(),
      estimatedValue: Number(form.estimatedValue) || 0,
      category: form.category,
      requirementSummary: form.requirementSummary.trim(),
      notes: form.notes.trim(),
      address: form.address,
    };

    if (!isEdit) {
      payload.assignedTo = form.assignedTo || null;
    }

    try {
      await onSubmit(payload);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to save lead.'));
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title={isEdit ? `Edit Lead: ${lead.companyName}` : 'Add New Lead'}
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
        <div className="lead-form-section">Lead Information</div>
        <div className="lead-form-grid">
          <Input
            label="Company Name"
            name="companyName"
            value={form.companyName}
            onChange={(e) => handleField('companyName', e.target.value)}
            required
          />
          <Input
            label="Contact Person Name"
            name="contactPersonName"
            value={form.contactPersonName}
            onChange={(e) => handleField('contactPersonName', e.target.value)}
            required
          />
          <Input
            label="Mobile Number"
            name="mobile"
            value={form.mobile}
            onChange={(e) => handleField('mobile', e.target.value)}
            required
          />
          <Input
            label="Alternate Mobile"
            name="alternateMobile"
            value={form.alternateMobile}
            onChange={(e) => handleField('alternateMobile', e.target.value)}
          />
          <Input
            label="Email Address"
            name="email"
            type="email"
            value={form.email}
            onChange={(e) => handleField('email', e.target.value)}
          />
          <Input
            label="Lead Source"
            name="source"
            placeholder="e.g., Website, IndiaMART, Referral"
            value={form.source}
            onChange={(e) => handleField('source', e.target.value)}
          />
          <Input
            label="Estimated Value (₹)"
            name="estimatedValue"
            type="number"
            min={0}
            value={form.estimatedValue}
            onChange={(e) => handleField('estimatedValue', e.target.value)}
          />
          <Select
            label="Category"
            name="category"
            value={form.category}
            onChange={(e) => handleField('category', e.target.value)}
            options={LEAD_CATEGORIES}
          />
          {!isEdit && (
            <div className="lead-form-full">
              <Select
                label="Assign To Employee"
                name="assignedTo"
                value={form.assignedTo}
                onChange={(e) => handleField('assignedTo', e.target.value)}
                placeholder="Unassigned"
                options={employees.map((emp) => ({
                  value: emp._id,
                  label: `${emp.name}${emp.designation ? ` (${emp.designation})` : ''}`,
                }))}
              />
            </div>
          )}
        </div>

        <div className="lead-form-section">Location</div>
        <div className="lead-form-grid">
          <Input
            label="Address Line 1"
            name="line1"
            value={form.address.line1}
            onChange={(e) => handleAddress('line1', e.target.value)}
          />
          <Input
            label="City"
            name="city"
            value={form.address.city}
            onChange={(e) => handleAddress('city', e.target.value)}
          />
          <Input
            label="State"
            name="state"
            value={form.address.state}
            onChange={(e) => handleAddress('state', e.target.value)}
          />
          <Input
            label="Pincode"
            name="pincode"
            value={form.address.pincode}
            onChange={(e) => handleAddress('pincode', e.target.value)}
          />
        </div>

        <div className="lead-form-section">Requirements &amp; Notes</div>
        <div className="lead-form-grid">
          <div className="lead-form-full">
            <Textarea
              label="Requirement Summary"
              name="requirementSummary"
              value={form.requirementSummary}
              onChange={(e) => handleField('requirementSummary', e.target.value)}
            />
          </div>
          <div className="lead-form-full">
            <Textarea
              label="Notes"
              name="notes"
              value={form.notes}
              onChange={(e) => handleField('notes', e.target.value)}
            />
          </div>
        </div>

        <div className="lead-form-actions">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {isEdit ? 'Save Changes' : 'Create Lead'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default LeadFormModal;
