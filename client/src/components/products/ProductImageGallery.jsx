import { useRef } from 'react';
import { Star, Trash2, Upload } from 'lucide-react';
import { resolveAssetUrl } from '../../config/env';
import Button from '../common/Button';
import Card from '../common/Card';
import StatusBadge from '../common/StatusBadge';
import './ProductImageGallery.css';

export function ProductImageGallery({
  images = [],
  canEdit = false,
  uploading = false,
  onUpload,
  onSetPrimary,
  onDelete,
}) {
  const fileRef = useRef(null);

  const handleFileSelect = (e) => {
    const files = e.target.files;
    if (files?.length) {
      onUpload(files);
      e.target.value = '';
    }
  };

  return (
    <Card
      title={`Product Photographs (${images.length}/8)`}
      actions={
        canEdit &&
        images.length < 8 && (
          <>
            <input
              ref={fileRef}
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileSelect}
              style={{ display: 'none' }}
            />
            <Button
              size="sm"
              loading={uploading}
              onClick={() => fileRef.current?.click()}
            >
              <Upload size={14} />
              <span>Upload Photos</span>
            </Button>
          </>
        )
      }
    >
      {!images.length ? (
        <p className="text-muted" style={{ fontSize: '0.86rem' }}>
          No photographs uploaded yet. Upload up to 8 product images for quotation PDFs.
        </p>
      ) : (
        <div className="product-gallery-grid">
          {images.map((img) => (
            <div key={img._id} className="product-gallery-card">
              <div className="product-gallery-img-wrap">
                <img src={resolveAssetUrl(img.url)} alt={img.originalName || 'Product'} />
              </div>
              <div className="product-gallery-actions">
                {img.isPrimary ? (
                  <StatusBadge status="Primary" tone="success" />
                ) : canEdit ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => onSetPrimary(img._id)}
                    title="Set as primary photo"
                  >
                    <Star size={13} />
                    <span>Primary</span>
                  </Button>
                ) : (
                  <span />
                )}

                {canEdit && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onDelete(img._id)}
                    title="Delete photo"
                  >
                    <Trash2 size={14} className="text-danger" />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

export default ProductImageGallery;
