import { useEffect, useState } from 'react';
import { getApiErrorMessage } from '../../api/axiosInstance';
import { customerApi } from '../../api/customerApi';
import { leadApi } from '../../api/leadApi';
import { userApi } from '../../api/userApi';
import { useSettings } from '../../context/SettingsContext';
import Button from '../common/Button';
import Card from '../common/Card';
import Input from '../common/Input';
import Select from '../common/Select';
import Textarea from '../common/Textarea';
import QuotationChargesSummary from './QuotationChargesSummary';
import QuotationItemsTable from './QuotationItemsTable';
import './QuotationForm.css';

const toInputDate = (val, fallbackDays = 0) => {
  const date = val ? new Date(val) : new Date(Date.now() + fallbackDays * 86400000);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
};

export function QuotationForm({
  mode = 'create',
  initialQuotation = null,
  onSubmit,
  onCancel,
  saving = false,
}) {
  const { settings } = useSettings();
  const cfg = settings?.quotationConfig || {};

  const [customers, setCustomers] = useState([]);
  const [leads, setLeads] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [error, setError] = useState('');

  const [form, setForm] = useState(() => ({
    customerId:
      initialQuotation?.customerId?._id ||
      initialQuotation?.customerId ||
      initialQuotation?.customer?._id ||
      initialQuotation?.customer ||
      '',
    leadId:
      initialQuotation?.leadId?._id ||
      initialQuotation?.leadId ||
      initialQuotation?.lead?._id ||
      initialQuotation?.lead ||
      '',
    assignedTo: initialQuotation?.assignedTo?._id || initialQuotation?.assignedTo || '',
    quotationDate: toInputDate(initialQuotation?.quotationDate, 0),
    validityDate: toInputDate(
      initialQuotation?.validityDate,
      cfg.defaultValidityDays ?? 30
    ),
    subject: initialQuotation?.subject || '',
    taxType: initialQuotation?.taxType || cfg.defaultTaxType || 'CGST_SGST',
    overallDiscountType: initialQuotation?.overallDiscountType || 'NONE',
    overallDiscountValue: initialQuotation?.overallDiscountValue ?? 0,
    roundToNearestRupee: Boolean(initialQuotation?.roundToNearestRupee),
    additionalCharges: initialQuotation?.additionalCharges || [],
    items: initialQuotation?.items?.length
      ? initialQuotation.items.map((it) => ({
          productId: it.product?._id || it.product || '',
          productName: it.productName || '',
          productCode: it.productCode || '',
          make: it.make || '',
          hsnCode: it.hsnCode || '',
          description: it.description || '',
          includeImage: Boolean(it.includeImage),
          imageUrl: it.imageUrl || '',
          technicalSpecs: it.technicalSpecs || [],
          quantity: it.quantity ?? 1,
          unit: it.unit || 'Nos',
          unitPrice: it.unitPrice ?? 0,
          discountType: it.discountType || 'NONE',
          discountValue: it.discountValue ?? 0,
          gstRate: it.gstRate ?? cfg.defaultGstRate ?? 18,
        }))
      : [],
    paymentTerms: initialQuotation?.paymentTerms ?? cfg.defaultPaymentTerms ?? '',
    deliveryTerms: initialQuotation?.deliveryTerms ?? cfg.defaultDeliveryTerms ?? '',
    termsAndConditions:
      initialQuotation?.termsAndConditions ?? cfg.defaultTermsAndConditions ?? '',
    internalNotes: initialQuotation?.internalNotes || '',
    revisionNotes: '',
  }));

  useEffect(() => {
    Promise.all([
      customerApi.getCustomers({ isActive: true, limit: 100 }),
      leadApi.getLeads({ limit: 100 }),
      userApi.getAssignableEmployees(),
    ])
      .then(([cRes, lRes, empList]) => {
        setCustomers(cRes.data || []);
        setLeads(lRes.data?.leads || []);
        setEmployees(Array.isArray(empList) ? empList : []);
      })
      .catch(() => {});
  }, []);

  const handleField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const submitWithStatus = async (statusChoice) => {
    setError('');
    if (mode !== 'revise' && !form.customerId) {
      setError('Please select a customer.');
      return;
    }
    if (!form.items.length) {
      setError('Please add at least one product or custom item.');
      return;
    }
    const invalidItem = form.items.find(
      (it) => !it.productName?.trim() || Number(it.quantity) <= 0
    );
    if (invalidItem) {
      setError('Every line item must have a product name and quantity greater than 0.');
      return;
    }

    const cleanedItems = form.items.map((it) => ({
      ...(it.productId ? { productId: it.productId } : {}),
      productName: it.productName.trim(),
      productCode: (it.productCode || '').trim(),
      make: (it.make || '').trim(),
      hsnCode: (it.hsnCode || '').trim(),
      description: (it.description || '').trim(),
      includeImage: Boolean(it.includeImage),
      imageUrl: it.imageUrl || '',
      technicalSpecs: it.technicalSpecs || [],
      quantity: Number(it.quantity),
      unit: (it.unit || 'Nos').trim(),
      unitPrice: Number(it.unitPrice) || 0,
      discountType: it.discountType || 'NONE',
      discountValue: Number(it.discountValue) || 0,
      gstRate: Number(it.gstRate) || 0,
    }));

    const cleanedCharges = (form.additionalCharges || [])
      .filter((c) => c.label?.trim())
      .map((c) => ({
        label: c.label.trim(),
        amount: Number(c.amount) || 0,
        gstRate: Number(c.gstRate) || 0,
      }));

    const payload = {
      ...(mode !== 'revise' ? { customerId: form.customerId } : {}),
      leadId: form.leadId || null,
      assignedTo: form.assignedTo || null,
      quotationDate: form.quotationDate || undefined,
      validityDate: form.validityDate || undefined,
      subject: form.subject.trim(),
      taxType: form.taxType,
      items: cleanedItems,
      overallDiscountType: form.overallDiscountType,
      overallDiscountValue: Number(form.overallDiscountValue) || 0,
      additionalCharges: cleanedCharges,
      roundToNearestRupee: Boolean(form.roundToNearestRupee),
      paymentTerms: form.paymentTerms.trim(),
      deliveryTerms: form.deliveryTerms.trim(),
      termsAndConditions: form.termsAndConditions.trim(),
      internalNotes: form.internalNotes.trim(),
    };

    if (mode === 'create' || mode === 'revise') {
      payload.status = statusChoice;
    }
    if (mode === 'revise') {
      payload.revisionNotes = form.revisionNotes.trim();
    }

    try {
      await onSubmit(payload);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to save quotation.'));
    }
  };

  return (
    <div>
      {error && (
        <div
          className="mb-md"
          style={{
            padding: '0.75rem 1rem',
            borderRadius: '12px',
            backgroundColor: 'var(--color-danger-bg)',
            color: 'var(--color-danger)',
            fontSize: '0.86rem',
            fontWeight: 500,
          }}
        >
          {error}
        </div>
      )}

      <Card title="Customer & Quotation Details" className="mb-md">
        <div className="qtn-form-grid">
          <Select
            label="Customer"
            name="customerId"
            value={form.customerId}
            disabled={mode === 'revise'}
            onChange={(e) => handleField('customerId', e.target.value)}
            placeholder="Select customer..."
            required
            options={customers.map((c) => ({
              value: c._id,
              label: `${c.companyName} (${c.customerCode})`,
            }))}
          />
          <Select
            label="Linked Lead (Optional)"
            name="leadId"
            value={form.leadId}
            onChange={(e) => handleField('leadId', e.target.value)}
            placeholder="None"
            options={leads.map((l) => ({
              value: l._id,
              label: `${l.companyName} (${l.leadCode})`,
            }))}
          />
          <Select
            label="Assigned Employee"
            name="assignedTo"
            value={form.assignedTo}
            onChange={(e) => handleField('assignedTo', e.target.value)}
            placeholder="Current / Unassigned"
            options={employees.map((emp) => ({
              value: emp._id,
              label: emp.name,
            }))}
          />
          <Input
            label="Quotation Date"
            type="date"
            value={form.quotationDate}
            onChange={(e) => handleField('quotationDate', e.target.value)}
          />
          <Input
            label="Valid Until"
            type="date"
            value={form.validityDate}
            onChange={(e) => handleField('validityDate', e.target.value)}
          />
          <Input
            label="Subject (for Quotation PDF)"
            placeholder="e.g., Quotation of Robot and Power source"
            value={form.subject}
            onChange={(e) => handleField('subject', e.target.value)}
          />
          {mode === 'revise' && (
            <Input
              label="Revision Notes"
              placeholder="Reason for this revision..."
              value={form.revisionNotes}
              onChange={(e) => handleField('revisionNotes', e.target.value)}
            />
          )}
        </div>
      </Card>

      <QuotationItemsTable
        items={form.items}
        onChange={(nextItems) => handleField('items', nextItems)}
        defaultGstRate={cfg.defaultGstRate ?? 18}
      />

      <QuotationChargesSummary
        items={form.items}
        taxType={form.taxType}
        overallDiscountType={form.overallDiscountType}
        overallDiscountValue={form.overallDiscountValue}
        additionalCharges={form.additionalCharges}
        roundToNearestRupee={form.roundToNearestRupee}
        onChange={handleField}
      />

      <Card title="Terms, Conditions & Notes" className="mb-md">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 1rem' }}>
          <Textarea
            label="Payment Terms"
            value={form.paymentTerms}
            onChange={(e) => handleField('paymentTerms', e.target.value)}
          />
          <Textarea
            label="Delivery Terms"
            value={form.deliveryTerms}
            onChange={(e) => handleField('deliveryTerms', e.target.value)}
          />
        </div>
        <Textarea
          label="Terms & Conditions"
          value={form.termsAndConditions}
          onChange={(e) => handleField('termsAndConditions', e.target.value)}
        />
        <Textarea
          label="Internal Notes (Not printed on PDF)"
          value={form.internalNotes}
          onChange={(e) => handleField('internalNotes', e.target.value)}
        />
      </Card>

      <div className="qtn-form-actions">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>

        {mode === 'edit' ? (
          <Button type="button" loading={saving} onClick={() => submitWithStatus('Draft')}>
            Save Draft Changes
          </Button>
        ) : (
          <>
            <Button
              type="button"
              variant="secondary"
              loading={saving}
              onClick={() => submitWithStatus('Sent')}
            >
              {mode === 'revise' ? 'Create & Mark Sent' : 'Save & Mark Sent'}
            </Button>
            <Button
              type="button"
              loading={saving}
              onClick={() => submitWithStatus('Draft')}
            >
              {mode === 'revise' ? 'Save Revision as Draft' : 'Create Quotation'}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

export default QuotationForm;
