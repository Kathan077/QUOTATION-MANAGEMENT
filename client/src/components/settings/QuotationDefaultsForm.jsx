import { useEffect, useState } from 'react';
import Button from '../common/Button';
import Card from '../common/Card';
import Input from '../common/Input';
import Select from '../common/Select';
import Textarea from '../common/Textarea';
import './CompanyProfileForm.css';
import './QuotationDefaultsForm.css';

const buildInitialConfig = (settings) => {
  const cfg = settings?.quotationConfig || {};
  return {
    prefix: cfg.prefix || 'MTE/QTN',
    separator: cfg.separator || '/',
    includeFinancialYear: cfg.includeFinancialYear ?? true,
    paddingDigits: cfg.paddingDigits ?? 4,
    defaultValidityDays: cfg.defaultValidityDays ?? 30,
    defaultGstRate: cfg.defaultGstRate ?? 18,
    defaultTaxType: cfg.defaultTaxType || 'CGST_SGST',
    currencySymbol: cfg.currencySymbol || '₹',
    currencyCode: cfg.currencyCode || 'INR',
    defaultPaymentTerms: cfg.defaultPaymentTerms || '',
    defaultDeliveryTerms: cfg.defaultDeliveryTerms || '',
    defaultTermsAndConditions: cfg.defaultTermsAndConditions || '',
    footerNote: cfg.footerNote || '',
  };
};

export function QuotationDefaultsForm({ settings, onSave, saving }) {
  const [config, setConfig] = useState(() => buildInitialConfig(settings));

  useEffect(() => {
    setConfig(buildInitialConfig(settings));
  }, [settings]);

  const handleField = (key, value) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({
      quotationConfig: {
        ...config,
        paddingDigits: Number(config.paddingDigits),
        defaultValidityDays: Number(config.defaultValidityDays),
        defaultGstRate: Number(config.defaultGstRate),
      },
    });
  };

  return (
    <Card title="Quotation Numbering, GST & Default Terms">
      <form onSubmit={handleSubmit}>
        <div className="settings-section-title">Reference Numbering</div>
        <div className="settings-grid">
          <Input
            label="Quotation Prefix"
            name="prefix"
            value={config.prefix}
            onChange={(e) => handleField('prefix', e.target.value.toUpperCase())}
            required
          />
          <Select
            label="Separator"
            name="separator"
            value={config.separator}
            onChange={(e) => handleField('separator', e.target.value)}
            options={[
              { value: '/', label: 'Slash (/)' },
              { value: '-', label: 'Hyphen (-)' },
              { value: '_', label: 'Underscore (_)' },
            ]}
          />
          <Input
            label="Number Padding Digits"
            name="paddingDigits"
            type="number"
            min={3}
            max={8}
            value={config.paddingDigits}
            onChange={(e) => handleField('paddingDigits', e.target.value)}
          />
          <div style={{ display: 'flex', alignItems: 'center', paddingTop: '1.25rem' }}>
            <label className="settings-checkbox-row">
              <input
                type="checkbox"
                checked={config.includeFinancialYear}
                onChange={(e) => handleField('includeFinancialYear', e.target.checked)}
              />
              <span>Include Financial Year (e.g., 2026-27)</span>
            </label>
          </div>
        </div>

        <div className="settings-section-title">Taxation &amp; Validity Defaults</div>
        <div className="settings-grid">
          <Select
            label="Default Tax Type"
            name="defaultTaxType"
            value={config.defaultTaxType}
            onChange={(e) => handleField('defaultTaxType', e.target.value)}
            options={[
              { value: 'CGST_SGST', label: 'CGST + SGST (Intra-State)' },
              { value: 'IGST', label: 'IGST (Inter-State)' },
            ]}
          />
          <Input
            label="Default GST Rate (%)"
            name="defaultGstRate"
            type="number"
            min={0}
            max={100}
            step="0.01"
            value={config.defaultGstRate}
            onChange={(e) => handleField('defaultGstRate', e.target.value)}
          />
          <Input
            label="Default Validity (Days)"
            name="defaultValidityDays"
            type="number"
            min={1}
            max={365}
            value={config.defaultValidityDays}
            onChange={(e) => handleField('defaultValidityDays', e.target.value)}
          />
          <Input
            label="Currency Symbol"
            name="currencySymbol"
            value={config.currencySymbol}
            onChange={(e) => handleField('currencySymbol', e.target.value)}
          />
          <Input
            label="Currency Code"
            name="currencyCode"
            value={config.currencyCode}
            onChange={(e) => handleField('currencyCode', e.target.value.toUpperCase())}
          />
        </div>

        <div className="settings-section-title">Default Terms &amp; Footer</div>
        <div className="settings-grid">
          <Textarea
            label="Default Payment Terms"
            name="defaultPaymentTerms"
            value={config.defaultPaymentTerms}
            onChange={(e) => handleField('defaultPaymentTerms', e.target.value)}
          />
          <Textarea
            label="Default Delivery Terms"
            name="defaultDeliveryTerms"
            value={config.defaultDeliveryTerms}
            onChange={(e) => handleField('defaultDeliveryTerms', e.target.value)}
          />
          <div className="settings-grid-full">
            <Textarea
              label="Default Terms & Conditions"
              name="defaultTermsAndConditions"
              value={config.defaultTermsAndConditions}
              onChange={(e) => handleField('defaultTermsAndConditions', e.target.value)}
            />
          </div>
          <div className="settings-grid-full">
            <Input
              label="PDF Footer Note"
              name="footerNote"
              value={config.footerNote}
              onChange={(e) => handleField('footerNote', e.target.value)}
            />
          </div>
        </div>

        <div className="settings-actions-bar">
          <Button type="submit" loading={saving}>
            Save Quotation Defaults
          </Button>
        </div>
      </form>
    </Card>
  );
}

export default QuotationDefaultsForm;
