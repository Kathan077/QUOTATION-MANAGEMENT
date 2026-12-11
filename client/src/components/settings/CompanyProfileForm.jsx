import { useEffect, useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { resolveAssetUrl } from '../../config/env';
import Button from '../common/Button';
import Card from '../common/Card';
import Input from '../common/Input';
import './CompanyProfileForm.css';

const buildInitialForm = (settings) => ({
  companyName: settings?.companyName || '',
  tagline: settings?.tagline || '',
  contactPerson: settings?.contactPerson || '',
  email: settings?.email || '',
  phone: settings?.phone || '',
  alternatePhone: settings?.alternatePhone || '',
  website: settings?.website || '',
  gstin: settings?.gstin || '',
  pan: settings?.pan || '',
  address: {
    line1: settings?.address?.line1 || '',
    line2: settings?.address?.line2 || '',
    city: settings?.address?.city || '',
    state: settings?.address?.state || '',
    stateCode: settings?.address?.stateCode || '',
    pincode: settings?.address?.pincode || '',
    country: settings?.address?.country || 'India',
  },
  bankDetails: {
    bankName: settings?.bankDetails?.bankName || '',
    accountName: settings?.bankDetails?.accountName || '',
    accountNumber: settings?.bankDetails?.accountNumber || '',
    ifscCode: settings?.bankDetails?.ifscCode || '',
    branch: settings?.bankDetails?.branch || '',
  },
});

export function CompanyProfileForm({ settings, onSave, onUploadLogo, saving, uploadingLogo }) {
  const [form, setForm] = useState(() => buildInitialForm(settings));
  const fileInputRef = useRef(null);

  useEffect(() => {
    setForm(buildInitialForm(settings));
  }, [settings]);

  const handleField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleNested = (section, key, value) => {
    setForm((prev) => ({
      ...prev,
      [section]: { ...prev[section], [key]: value },
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(form);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadLogo(file);
      e.target.value = '';
    }
  };

  return (
    <Card title="Company Profile, Branding & Bank Details">
      <div className="settings-logo-box">
        <div className="settings-logo-preview">
          {settings?.logoUrl ? (
            <img src={resolveAssetUrl(settings.logoUrl)} alt="Company Logo" />
          ) : (
            <span className="text-muted" style={{ fontSize: '0.75rem' }}>
              No logo uploaded
            </span>
          )}
        </div>
        <div className="settings-logo-actions">
          <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>Company Logo (for A4 PDFs)</div>
          <div className="text-muted" style={{ fontSize: '0.78rem' }}>
            Recommended PNG or JPG. Uploaded logo is embedded into every quotation PDF.
          </div>
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
              style={{ display: 'none' }}
            />
            <Button
              variant="secondary"
              size="sm"
              loading={uploadingLogo}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={15} />
              <span>Upload Logo</span>
            </Button>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="settings-section-title">Basic Information</div>
        <div className="settings-grid">
          <Input
            label="Company Name"
            name="companyName"
            value={form.companyName}
            onChange={(e) => handleField('companyName', e.target.value)}
            required
          />
          <Input
            label="Tagline"
            name="tagline"
            value={form.tagline}
            onChange={(e) => handleField('tagline', e.target.value)}
          />
          <Input
            label="Contact Person"
            name="contactPerson"
            value={form.contactPerson}
            onChange={(e) => handleField('contactPerson', e.target.value)}
          />
          <Input
            label="Business Email"
            name="email"
            type="email"
            value={form.email}
            onChange={(e) => handleField('email', e.target.value)}
          />
          <Input
            label="Phone"
            name="phone"
            value={form.phone}
            onChange={(e) => handleField('phone', e.target.value)}
          />
          <Input
            label="Alternate Phone"
            name="alternatePhone"
            value={form.alternatePhone}
            onChange={(e) => handleField('alternatePhone', e.target.value)}
          />
          <Input
            label="Website"
            name="website"
            value={form.website}
            onChange={(e) => handleField('website', e.target.value)}
          />
          <Input
            label="GSTIN"
            name="gstin"
            value={form.gstin}
            onChange={(e) => handleField('gstin', e.target.value.toUpperCase())}
          />
          <Input
            label="PAN"
            name="pan"
            value={form.pan}
            onChange={(e) => handleField('pan', e.target.value.toUpperCase())}
          />
        </div>

        <div className="settings-section-title">Registered Address</div>
        <div className="settings-grid">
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
          <Input
            label="Country"
            name="country"
            value={form.address.country}
            onChange={(e) => handleNested('address', 'country', e.target.value)}
          />
        </div>

        <div className="settings-section-title">Bank Details (Printed on Quotations)</div>
        <div className="settings-grid">
          <Input
            label="Bank Name"
            name="bankName"
            value={form.bankDetails.bankName}
            onChange={(e) => handleNested('bankDetails', 'bankName', e.target.value)}
          />
          <Input
            label="Account Name"
            name="accountName"
            value={form.bankDetails.accountName}
            onChange={(e) => handleNested('bankDetails', 'accountName', e.target.value)}
          />
          <Input
            label="Account Number"
            name="accountNumber"
            value={form.bankDetails.accountNumber}
            onChange={(e) => handleNested('bankDetails', 'accountNumber', e.target.value)}
          />
          <Input
            label="IFSC Code"
            name="ifscCode"
            value={form.bankDetails.ifscCode}
            onChange={(e) => handleNested('bankDetails', 'ifscCode', e.target.value.toUpperCase())}
          />
          <Input
            label="Branch"
            name="branch"
            value={form.bankDetails.branch}
            onChange={(e) => handleNested('bankDetails', 'branch', e.target.value)}
          />
        </div>

        <div className="settings-actions-bar">
          <Button type="submit" loading={saving}>
            Save Company Profile
          </Button>
        </div>
      </form>
    </Card>
  );
}

export default CompanyProfileForm;
