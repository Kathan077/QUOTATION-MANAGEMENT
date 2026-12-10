import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Edit2 } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { getApiErrorMessage } from '../../api/axiosInstance';
import { productApi } from '../../api/productApi';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import DataTable from '../../components/common/DataTable';
import Loader from '../../components/common/Loader';
import PageHeader from '../../components/common/PageHeader';
import StatusBadge from '../../components/common/StatusBadge';
import ProductFormModal from '../../components/products/ProductFormModal';
import ProductImageGallery from '../../components/products/ProductImageGallery';
import { PERMISSIONS } from '../../config/permissions';
import { ROUTES } from '../../config/routes';
import { useToast } from '../../context/ToastContext';
import { useModal } from '../../hooks/useModal';
import { usePermission } from '../../hooks/usePermission';
import { formatCurrency } from '../../utils/formatCurrency';
import './ProductDetailsPage.css';

export function ProductDetailsPage() {
  const { id } = useParams();
  const { can } = usePermission();
  const { showSuccess, showError } = useToast();
  const modal = useModal();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const canEdit = can(...PERMISSIONS.PRODUCTS.EDIT);
  const canUpload = can(...PERMISSIONS.PRODUCTS.CREATE) || canEdit;

  const loadProduct = useCallback(async () => {
    setLoading(true);
    try {
      const data = await productApi.getProductById(id);
      setProduct(data);
    } catch (err) {
      showError(getApiErrorMessage(err, 'Failed to load product details.'));
    } finally {
      setLoading(false);
    }
  }, [id, showError]);

  useEffect(() => {
    loadProduct();
  }, [loadProduct]);

  const handleUpdate = async (payload, files = []) => {
    setSaving(true);
    try {
      let updated = await productApi.updateProduct(id, payload);
      if (files?.length) {
        updated = await productApi.uploadProductImages(id, files);
      }
      setProduct(updated);
      showSuccess('Product updated successfully.');
      modal.close();
    } finally {
      setSaving(false);
    }
  };

  const handleUploadImages = async (files) => {
    setUploading(true);
    try {
      const updated = await productApi.uploadProductImages(id, files);
      setProduct(updated);
      showSuccess('Product photographs uploaded.');
    } catch (err) {
      showError(getApiErrorMessage(err, 'Failed to upload photographs.'));
    } finally {
      setUploading(false);
    }
  };

  const handleSetPrimary = async (imageId) => {
    try {
      const updated = await productApi.setPrimaryImage(id, imageId);
      setProduct(updated);
      showSuccess('Primary photograph updated.');
    } catch (err) {
      showError(getApiErrorMessage(err, 'Unable to update primary photo.'));
    }
  };

  const handleDeleteImage = async (imageId) => {
    try {
      const updated = await productApi.deleteImage(id, imageId);
      setProduct(updated);
      showSuccess('Photograph deleted.');
    } catch (err) {
      showError(getApiErrorMessage(err, 'Unable to delete photograph.'));
    }
  };

  if (loading) {
    return <Loader text="Loading product details..." />;
  }

  if (!product) {
    return (
      <Card>
        <p className="text-danger">Product not found.</p>
        <div className="mt-sm">
          <Link to={ROUTES.PRODUCTS}>
            <Button size="sm">Back to Products</Button>
          </Link>
        </div>
      </Card>
    );
  }

  const specColumns = [
    { key: 'label', title: 'Parameter' },
    { key: 'value', title: 'Specification' },
    { key: 'unit', title: 'Unit', render: (row) => row.unit || '—' },
  ];

  return (
    <div>
      <PageHeader
        title={product.productName}
        subtitle={`Product Code: ${product.productCode || '—'}`}
        actions={
          <>
            <Link to={ROUTES.PRODUCTS}>
              <Button variant="secondary">
                <ArrowLeft size={16} />
                <span>Back</span>
              </Button>
            </Link>
            {canEdit && (
              <Button onClick={() => modal.open(product)}>
                <Edit2 size={15} />
                <span>Edit Product</span>
              </Button>
            )}
          </>
        }
      />

      <Card
        title="Product Overview"
        actions={<StatusBadge status={product.isActive ? 'Active' : 'Inactive'} />}
        className="mb-md"
      >
        <div className="product-detail-grid">
          <div>
            <div className="product-detail-label">Category</div>
            <div className="product-detail-value">{product.category || 'General'}</div>
          </div>
          <div>
            <div className="product-detail-label">HSN / SAC Code</div>
            <div className="product-detail-value">{product.hsnCode || '—'}</div>
          </div>
          <div>
            <div className="product-detail-label">Unit Price</div>
            <div className="product-detail-value">
              {formatCurrency(product.unitPrice)} / {product.unit || 'Nos'}
            </div>
          </div>
          <div>
            <div className="product-detail-label">GST Rate</div>
            <div className="product-detail-value">{product.gstRate ?? 18}%</div>
          </div>
          {product.description && (
            <div style={{ gridColumn: '1 / -1' }}>
              <div className="product-detail-label">Description</div>
              <div className="product-detail-value" style={{ fontWeight: 400 }}>
                {product.description}
              </div>
            </div>
          )}
          {product.additionalInfo && (
            <div style={{ gridColumn: '1 / -1' }}>
              <div className="product-detail-label">Additional Information</div>
              <div className="product-detail-value" style={{ fontWeight: 400 }}>
                {product.additionalInfo}
              </div>
            </div>
          )}
        </div>
      </Card>

      <div className="mb-md">
        <ProductImageGallery
          images={product.images || []}
          canEdit={canUpload}
          uploading={uploading}
          onUpload={handleUploadImages}
          onSetPrimary={handleSetPrimary}
          onDelete={handleDeleteImage}
        />
      </div>

      <Card title="Technical Specifications">
        <DataTable
          columns={specColumns}
          data={product.technicalSpecs || []}
          rowKey="label"
          emptyTitle="No technical specifications"
          emptyDescription="Edit this product to add technical specification rows."
        />
      </Card>

      <ProductFormModal
        isOpen={modal.isOpen}
        onClose={modal.close}
        product={product}
        onSubmit={handleUpdate}
        saving={saving}
      />
    </div>
  );
}

export default ProductDetailsPage;
