import { useState } from 'react';
import { PackageSearch, Plus, Trash2 } from 'lucide-react';
import { formatCurrency } from '../../utils/formatCurrency';
import Button from '../common/Button';
import Card from '../common/Card';
import Input from '../common/Input';
import Select from '../common/Select';
import Textarea from '../common/Textarea';
import ProductSelectorModal from '../products/ProductSelectorModal';
import './QuotationItemsTable.css';

export function QuotationItemsTable({ items = [], onChange, defaultGstRate = 18 }) {
  const [selectorOpen, setSelectorOpen] = useState(false);

  const handleSelectProduct = (product) => {
    const imgs = product.images || [];
    const primary = imgs.find((i) => i.isPrimary) || imgs[0];

    const newItem = {
      productId: product._id,
      productName: product.productName,
      productCode: product.productCode || '',
      make: product.make || '',
      hsnCode: product.hsnCode || '',
      description: product.description || '',
      includeImage: Boolean(primary?.url),
      imageUrl: primary?.url || '',
      technicalSpecs: Array.isArray(product.technicalSpecs) ? product.technicalSpecs : [],
      quantity: 1,
      unit: product.unit || 'Nos',
      unitPrice: product.unitPrice ?? 0,
      discountType: 'NONE',
      discountValue: 0,
      gstRate: product.gstRate ?? defaultGstRate,
    };

    onChange([...items, newItem]);
  };

  const handleAddCustomItem = () => {
    onChange([
      ...items,
      {
        productId: '',
        productName: '',
        productCode: '',
        make: '',
        hsnCode: '',
        description: '',
        includeImage: false,
        imageUrl: '',
        technicalSpecs: [],
        quantity: 1,
        unit: 'Nos',
        unitPrice: 0,
        discountType: 'NONE',
        discountValue: 0,
        gstRate: defaultGstRate,
      },
    ]);
  };

  const handleUpdate = (index, field, value) => {
    onChange(items.map((item, i) => (i === index ? { ...item, [field]: value } : item)));
  };

  const handleRemove = (index) => {
    onChange(items.filter((_, i) => i !== index));
  };

  const computeRowTotal = (item) => {
    const gross = (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);
    const val = Number(item.discountValue) || 0;
    let disc = 0;
    if (item.discountType === 'PERCENT') disc = (gross * Math.min(100, val)) / 100;
    if (item.discountType === 'FLAT') disc = Math.min(gross, val);
    return Math.max(0, gross - disc);
  };

  return (
    <Card
      title={`Quotation Line Items (${items.length})`}
      actions={
        <div className="flex items-center gap-sm">
          <Button type="button" size="sm" onClick={() => setSelectorOpen(true)}>
            <PackageSearch size={15} />
            <span>Select Product</span>
          </Button>
          <Button type="button" variant="secondary" size="sm" onClick={handleAddCustomItem}>
            <Plus size={15} />
            <span>Custom Item</span>
          </Button>
        </div>
      }
      className="mb-md"
    >
      {!items.length ? (
        <p className="text-muted" style={{ fontSize: '0.86rem' }}>
          No items added yet. Click &quot;Select Product&quot; to pick from catalog or add a custom item.
        </p>
      ) : (
        <div className="qtn-items-list">
          {items.map((item, idx) => (
            <div key={idx} className="qtn-item-card">
              <div className="qtn-item-head">
                <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                  #{idx + 1} &bull; {item.productName || 'New Item'}{' '}
                  {item.productCode && (
                    <span className="text-muted" style={{ fontWeight: 500, fontSize: '0.78rem' }}>
                      ({item.productCode})
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-sm">
                  <span style={{ fontWeight: 700, fontSize: '0.88rem' }}>
                    Net: {formatCurrency(computeRowTotal(item))}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRemove(idx)}
                    title="Remove item"
                  >
                    <Trash2 size={15} className="text-danger" />
                  </Button>
                </div>
              </div>

              <div className="qtn-item-grid">
                <div className="qtn-item-span-2">
                  <Input
                    label="Product / Item Name"
                    value={item.productName}
                    onChange={(e) => handleUpdate(idx, 'productName', e.target.value)}
                    required
                  />
                </div>
                <Input
                  label="Make"
                  placeholder="e.g., CRP"
                  value={item.make || ''}
                  onChange={(e) => handleUpdate(idx, 'make', e.target.value)}
                />
                <Input
                  label="HSN Code"
                  value={item.hsnCode || ''}
                  onChange={(e) => handleUpdate(idx, 'hsnCode', e.target.value)}
                />
                <Input
                  label="Unit"
                  value={item.unit || 'Nos'}
                  onChange={(e) => handleUpdate(idx, 'unit', e.target.value)}
                />
                <Input
                  label="Quantity"
                  type="number"
                  min={0.01}
                  step="any"
                  value={item.quantity}
                  onChange={(e) => handleUpdate(idx, 'quantity', e.target.value)}
                  required
                />
                <Input
                  label="Unit Price (₹)"
                  type="number"
                  min={0}
                  step="0.01"
                  value={item.unitPrice}
                  onChange={(e) => handleUpdate(idx, 'unitPrice', e.target.value)}
                  required
                />
                <Select
                  label="Discount Type"
                  value={item.discountType || 'NONE'}
                  onChange={(e) => handleUpdate(idx, 'discountType', e.target.value)}
                  options={[
                    { value: 'NONE', label: 'No Discount' },
                    { value: 'PERCENT', label: 'Percentage (%)' },
                    { value: 'FLAT', label: 'Flat (₹)' },
                  ]}
                />
                <Input
                  label="Discount Value"
                  type="number"
                  min={0}
                  step="0.01"
                  disabled={item.discountType === 'NONE'}
                  value={item.discountValue ?? 0}
                  onChange={(e) => handleUpdate(idx, 'discountValue', e.target.value)}
                />
                <Input
                  label="GST Rate (%)"
                  type="number"
                  min={0}
                  max={100}
                  step="0.01"
                  value={item.gstRate ?? defaultGstRate}
                  onChange={(e) => handleUpdate(idx, 'gstRate', e.target.value)}
                />
                <div className="qtn-item-span-4">
                  <Textarea
                    label="Description"
                    value={item.description || ''}
                    onChange={(e) => handleUpdate(idx, 'description', e.target.value)}
                  />
                </div>
                {item.imageUrl && (
                  <div className="qtn-item-span-4">
                    <label className="qtn-checkbox-inline">
                      <input
                        type="checkbox"
                        checked={Boolean(item.includeImage)}
                        onChange={(e) => handleUpdate(idx, 'includeImage', e.target.checked)}
                      />
                      <span>Include product photograph in Quotation PDF</span>
                    </label>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <ProductSelectorModal
        isOpen={selectorOpen}
        onClose={() => setSelectorOpen(false)}
        onSelect={handleSelectProduct}
      />
    </Card>
  );
}

export default QuotationItemsTable;
