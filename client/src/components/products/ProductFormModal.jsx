import { useEffect, useRef, useState } from 'react';
import { Upload, X } from 'lucide-react';
import { getApiErrorMessage } from '../../api/axiosInstance';
import Button from '../common/Button';
import Input from '../common/Input';
import Modal from '../common/Modal';
import Textarea from '../common/Textarea';
import TechSpecsEditor from './TechSpecsEditor';
import './ProductFormModal.css';

const buildInitialForm = (product) => ({
  productName: product?.productName || '',
  productCode: product?.productCode || '',
  hsnCode: product?.hsnCode || '',
  category: product?.category || 'General',
  unitPrice: product?.unitPrice ?? '',
  unit: product?.unit || 'Nos',
  gstRate: product?.gstRate ?? 18,
  description: product?.description || '',
  additionalInfo: product?.additionalInfo || '',
  technicalSpecs: Array.isArray(product?.technicalSpecs)
    ? product.technicalSpecs.map((s) => ({
        label: s.label || '',
        value: s.value || '',
        unit: s.unit || '',
      }))
    : [],
});

export function ProductFormModal({ isOpen, onClose, product, onSubmit, saving }) {
  const isEdit = Boolean(product?._id);
  const [form, setForm] = useState(() => buildInitialForm(product));
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [error, setError] = useState('');
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setError('');
      setForm(buildInitialForm(product));
      setSelectedFiles([]);
    }
  }, [isOpen, product]);

  useEffect(() => {
    const urls = selectedFiles.map((file) => URL.createObjectURL(file));
    setPreviews(urls);
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [selectedFiles]);

  const handleField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const existingImageCount = product?.images?.length || 0;
  const maxAllowedNew = Math.max(0, 8 - existingImageCount);

  const handleFileSelect = (e) => {
    const incoming = Array.from(e.target.files || []);
    if (!incoming.length) return;
    setSelectedFiles((prev) => [...prev, ...incoming].slice(0, maxAllowedNew));
    e.target.value = '';
  };

  const handleRemoveFile = (index) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.productName.trim().length < 2) {
      setError('Product name must be at least 2 characters.');
      return;
    }
    if (form.unitPrice === '' || Number(form.unitPrice) < 0) {
      setError('Valid unit price is required.');
      return;
    }

    const cleanedSpecs = form.technicalSpecs
      .filter((s) => s.label.trim() && s.value.trim())
      .map((s) => ({
        label: s.label.trim(),
        value: s.value.trim(),
        unit: (s.unit || '').trim(),
      }));

    const payload = {
      productName: form.productName.trim(),
      hsnCode: form.hsnCode.trim(),
      category: form.category.trim() || 'General',
      unitPrice: Number(form.unitPrice),
      unit: form.unit.trim() || 'Nos',
      gstRate: Number(form.gstRate) || 0,
      description: form.description.trim(),
      additionalInfo: form.additionalInfo.trim(),
      technicalSpecs: cleanedSpecs,
    };

    if (form.productCode.trim()) {
      payload.productCode = form.productCode.trim().toUpperCase();
    }

    try {
      await onSubmit(payload, selectedFiles);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to save product.'));
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title={isEdit ? `Edit Product: ${product.productName}` : 'Add New Product'}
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
        <div className="product-form-grid">
          <Input
            label="Product Name"
            name="productName"
            value={form.productName}
            onChange={(e) => handleField('productName', e.target.value)}
            required
          />
          <Input
            label="Product Code (Auto if blank)"
            name="productCode"
            placeholder="e.g., PROD-001"
            value={form.productCode}
            onChange={(e) => handleField('productCode', e.target.value.toUpperCase())}
          />
          <Input
            label="Category"
            name="category"
            value={form.category}
            onChange={(e) => handleField('category', e.target.value)}
          />
          <Input
            label="HSN / SAC Code"
            name="hsnCode"
            value={form.hsnCode}
            onChange={(e) => handleField('hsnCode', e.target.value)}
          />
          <Input
            label="Unit Price (₹)"
            name="unitPrice"
            type="number"
            min={0}
            step="0.01"
            value={form.unitPrice}
            onChange={(e) => handleField('unitPrice', e.target.value)}
            required
          />
          <Input
            label="Unit"
            name="unit"
            placeholder="Nos, Set, Kg..."
            value={form.unit}
            onChange={(e) => handleField('unit', e.target.value)}
          />
          <Input
            label="GST Rate (%)"
            name="gstRate"
            type="number"
            min={0}
            max={100}
            step="0.01"
            value={form.gstRate}
            onChange={(e) => handleField('gstRate', e.target.value)}
          />
          <div className="product-form-full">
            <Textarea
              label="Description"
              name="description"
              value={form.description}
              onChange={(e) => handleField('description', e.target.value)}
            />
          </div>
          <div className="product-form-full mb-md">
            <TechSpecsEditor
              specs={form.technicalSpecs}
              onChange={(nextSpecs) => handleField('technicalSpecs', nextSpecs)}
            />
          </div>

          <div className="product-form-full mb-md">
            <div className="product-upload-box">
              <div className="flex items-center justify-between gap-sm">
                <div>
                  <div className="form-label">
                    Product Photographs ({existingImageCount + selectedFiles.length}/8)
                  </div>
                  <div className="text-muted" style={{ fontSize: '0.76rem' }}>
                    Attach PNG, JPG, or WEBP images directly while saving this product.
                  </div>
                </div>
                {maxAllowedNew > 0 && (
                  <>
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleFileSelect}
                      style={{ display: 'none' }}
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Upload size={14} />
                      <span>Select Photos</span>
                    </Button>
                  </>
                )}
              </div>

              {previews.length > 0 && (
                <div className="product-upload-previews">
                  {previews.map((url, idx) => (
                    <div key={url} className="product-upload-chip">
                      <img src={url} alt={`Preview ${idx + 1}`} />
                      <button
                        type="button"
                        className="product-upload-remove"
                        onClick={() => handleRemoveFile(idx)}
                        aria-label="Remove selected image"
                      >
                        <X size={11} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="product-form-full">
            <Textarea
              label="Additional Information"
              name="additionalInfo"
              value={form.additionalInfo}
              onChange={(e) => handleField('additionalInfo', e.target.value)}
            />
          </div>
        </div>

        <div className="product-form-actions">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {isEdit ? 'Save Changes' : 'Create Product'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default ProductFormModal;
