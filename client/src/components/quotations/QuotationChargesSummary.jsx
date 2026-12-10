import { Plus, Trash2 } from 'lucide-react';
import { formatCurrency } from '../../utils/formatCurrency';
import { calculateQuotationPreview } from '../../utils/quotationCalculations';
import Button from '../common/Button';
import Card from '../common/Card';
import Input from '../common/Input';
import Select from '../common/Select';
import './QuotationChargesSummary.css';

export function QuotationChargesSummary({
  items = [],
  taxType,
  overallDiscountType,
  overallDiscountValue,
  additionalCharges = [],
  roundToNearestRupee,
  onChange,
}) {
  const totals = calculateQuotationPreview({
    items,
    overallDiscountType,
    overallDiscountValue,
    additionalCharges,
    taxType,
    roundToNearestRupee,
  });

  const handleAddCharge = () => {
    onChange('additionalCharges', [
      ...additionalCharges,
      { label: '', amount: 0, gstRate: 0 },
    ]);
  };

  const handleUpdateCharge = (index, field, val) => {
    onChange(
      'additionalCharges',
      additionalCharges.map((ch, i) => (i === index ? { ...ch, [field]: val } : ch))
    );
  };

  const handleRemoveCharge = (index) => {
    onChange(
      'additionalCharges',
      additionalCharges.filter((_, i) => i !== index)
    );
  };

  return (
    <Card title="Discounts, Additional Charges & Tax Summary" className="mb-md">
      <div className="qtn-summary-layout">
        <div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 0.85rem' }}>
            <Select
              label="Tax Type"
              value={taxType}
              onChange={(e) => onChange('taxType', e.target.value)}
              options={[
                { value: 'CGST_SGST', label: 'CGST + SGST (Intra-State)' },
                { value: 'IGST', label: 'IGST (Inter-State)' },
              ]}
            />
            <Select
              label="Overall Discount Type"
              value={overallDiscountType}
              onChange={(e) => onChange('overallDiscountType', e.target.value)}
              options={[
                { value: 'NONE', label: 'None' },
                { value: 'PERCENT', label: 'Percentage (%)' },
                { value: 'FLAT', label: 'Flat (₹)' },
              ]}
            />
            <Input
              label="Overall Discount Value"
              type="number"
              min={0}
              step="0.01"
              disabled={overallDiscountType === 'NONE'}
              value={overallDiscountValue}
              onChange={(e) => onChange('overallDiscountValue', e.target.value)}
            />
            <div style={{ display: 'flex', alignItems: 'center', paddingTop: '1rem' }}>
              <label className="qtn-checkbox-inline">
                <input
                  type="checkbox"
                  checked={Boolean(roundToNearestRupee)}
                  onChange={(e) => onChange('roundToNearestRupee', e.target.checked)}
                />
                <span>Round Grand Total to nearest ₹</span>
              </label>
            </div>
          </div>

          <div className="flex items-center justify-between mb-sm" style={{ marginTop: '0.5rem' }}>
            <span className="form-label">Additional Charges (Freight, Packing, etc.)</span>
            <Button type="button" variant="secondary" size="sm" onClick={handleAddCharge}>
              <Plus size={14} />
              <span>Add Charge</span>
            </Button>
          </div>

          {additionalCharges.map((ch, idx) => (
            <div key={idx} className="qtn-charge-row">
              <Input
                placeholder="Charge label (e.g., Freight)"
                value={ch.label}
                onChange={(e) => handleUpdateCharge(idx, 'label', e.target.value)}
              />
              <Input
                type="number"
                min={0}
                placeholder="Amount"
                value={ch.amount}
                onChange={(e) => handleUpdateCharge(idx, 'amount', e.target.value)}
              />
              <Input
                type="number"
                min={0}
                max={100}
                placeholder="GST %"
                value={ch.gstRate}
                onChange={(e) => handleUpdateCharge(idx, 'gstRate', e.target.value)}
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => handleRemoveCharge(idx)}
              >
                <Trash2 size={14} className="text-danger" />
              </Button>
            </div>
          ))}
        </div>

        <div className="qtn-totals-box">
          <div className="qtn-total-line">
            <span>Items Subtotal</span>
            <span>{formatCurrency(totals.itemsSubtotal)}</span>
          </div>
          {totals.overallDiscountAmount > 0 && (
            <div className="qtn-total-line">
              <span>Overall Discount</span>
              <span>- {formatCurrency(totals.overallDiscountAmount)}</span>
            </div>
          )}
          {totals.chargesSubtotal > 0 && (
            <div className="qtn-total-line">
              <span>Additional Charges</span>
              <span>{formatCurrency(totals.chargesSubtotal)}</span>
            </div>
          )}
          {taxType === 'CGST_SGST' ? (
            <>
              <div className="qtn-total-line">
                <span>CGST</span>
                <span>{formatCurrency(totals.cgstAmount)}</span>
              </div>
              <div className="qtn-total-line">
                <span>SGST</span>
                <span>{formatCurrency(totals.sgstAmount)}</span>
              </div>
            </>
          ) : (
            <div className="qtn-total-line">
              <span>IGST</span>
              <span>{formatCurrency(totals.igstAmount)}</span>
            </div>
          )}
          {totals.roundOff !== 0 && (
            <div className="qtn-total-line">
              <span>Round Off</span>
              <span>{totals.roundOff}</span>
            </div>
          )}
          <div className="qtn-grand-total">
            <span>Estimated Grand Total</span>
            <span>{formatCurrency(totals.grandTotal)}</span>
          </div>
          <div className="text-muted" style={{ fontSize: '0.74rem' }}>
            Final totals &amp; amount-in-words are verified server-side on save.
          </div>
        </div>
      </div>
    </Card>
  );
}

export default QuotationChargesSummary;
