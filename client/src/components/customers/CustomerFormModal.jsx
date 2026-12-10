import { useEffect, useState } from 'react';
import { getApiErrorMessage } from '../../api/axiosInstance';
import Button from '../common/Button';
import Input from '../common/Input';
import Modal from '../common/Modal';
import Select from '../common/Select';
import Textarea from '../common/Textarea';
import './CustomerFormModal.css';

const buildInitialForm = (customer) => ({
  companyName: customer?.companyName || '',
  contactPersonName: customer?.contactPersonName || '',
  mobile: customer?.mobile || '',
  alternateMobile: customer?.alternateMobile || '',
  email: customer?.email || '',
  assignedTo: customer?.assignedTo?._id || customer?.assignedTo || '',
  additionalInfo: customer?.additionalInfo || '',
  address: {
    line1: customer?.address?.line1 || '',
    line2: customer?.address?.line2 || '',
    city: customer?.address?.city || '',
    state: customer?.address?.state || '',
    stateCode: customer?.address?.stateCode || '',
    pincode: customer?.address?.pincode || '',
    country: customer?.address?.country || 'India',
  },
  businessDetails: {
    gstin: customer?.businessDetails?.gstin || '',
    pan: customer?.businessDetails?.pan || '',
    industry: customer?.businessDetails?.industry || '',
    businessType: customer?.businessDetails?.businessType || '',
    website: customer?.businessDetails?.website || '',
  },
});

export function CustomerFormModal({
  isOpen,
  onClose,
  customer,
  employees = [],
  onSubmit,
  saving,
}) {
  const isEdit = Boolean(customer?._id);
  const [form, setForm] = useState(() => buildInitialForm(customer));
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setError('');
      setForm(buildInitialForm(customer));
    }
  }, [isOpen, customer]);

  const handleField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleNested = (section, key, value) => {
    setForm((prev) => ({
      ...prev,
      [section]: { ...prev[section], [key]: value },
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
      additionalInfo: form.additionalInfo.trim(),
      assignedTo: form.assignedTo || null,
      address: form.address,
      businessDetails: form.businessDetails,
    };

    try {
      await onSubmit(payload);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to save customer.'));
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title={isEdit ? `Edit Customer: ${customer.companyName}` : 'Add New Customer'}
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
        <div className="customer-form-section">Primary Contact</div>
        <div className="customer-form-grid">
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
          <Select
            label="Assigned Employee"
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

        <div className="customer-form-section">Address</div>
        <div className="customer-form-grid">
          <Input
            label="Address Line 1"
            name="line1"
            value={form.address.line1}
            onChange={(e) => handleNested('address', 'line1', e.target.value)}
          />
          <Input
            label="Address Line 2"
            name="line2"
            value={form.address.line2}
            onChange={(e) => handleNested('address', 'line2', e.target.value)}
          />
          <Input
            label="City"
            name="city"
            value={form.address.city}
            onChange={(e) => handleNested('address', 'city', e.target.value)}
          />
          <Input
            label="State"
            name="state"
            value={form.address.state}
            onChange={(e) => handleNested('address', 'state', e.target.value)}
          />
          <Input
            label="State Code"
            name="stateCode"
            value={form.address.stateCode}
            onChange={(e) => handleNested('address', 'stateCode', e.target.value)}
          />
          <Input
            label="Pincode"
            name="pincode"
            value={form.address.pincode}
            onChange={(e) => handleNested('address', 'pincode', e.target.value)}
          />
        </div>

        <div className="customer-form-section">Business Details</div>
        <div className="customer-form-grid">
          <Input
            label="GSTIN"
            name="gstin"
            value={form.businessDetails.gstin}
            onChange={(e) =>
              handleNested('businessDetails', 'gstin', e.target.value.toUpperCase())
            }
          />
          <Input
            label="PAN"
            name="pan"
            value={form.businessDetails.pan}
            onChange={(e) =>
              handleNested('businessDetails', 'pan', e.target.value.toUpperCase())
            }
          />
          <Input
            label="Industry"
            name="industry"
            value={form.businessDetails.industry}
            onChange={(e) => handleNested('businessDetails', 'industry', e.target.value)}
          />
          <Input
            label="Business Type"
            name="businessType"
            value={form.businessDetails.businessType}
            onChange={(e) => handleNested('businessDetails', 'businessType', e.target.value)}
          />
          <div className="customer-form-full">
            <Input
              label="Website"
              name="website"
              value={form.businessDetails.website}
              onChange={(e) => handleNested('businessDetails', 'website', e.target.value)}
            />
          </div>
          <div className="customer-form-full">
            <Textarea
              label="Additional Information"
              name="additionalInfo"
              value={form.additionalInfo}
              onChange={(e) => handleField('additionalInfo', e.target.value)}
            />
          </div>
        </div>

        <div className="customer-form-actions">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {isEdit ? 'Save Changes' : 'Create Customer'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default CustomerFormModal;
