import { useEffect, useState } from 'react';
import { Package, Plus } from 'lucide-react';
import { productApi } from '../../api/productApi';
import { resolveAssetUrl } from '../../config/env';
import { useDebounce } from '../../hooks/useDebounce';
import { formatCurrency } from '../../utils/formatCurrency';
import Button from '../common/Button';
import Loader from '../common/Loader';
import Modal from '../common/Modal';
import SearchBar from '../common/SearchBar';
import './ProductSelectorModal.css';

export function ProductSelectorModal({ isOpen, onClose, onSelect }) {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    productApi
      .getProducts({ search: debouncedSearch, isActive: true, limit: 25 })
      .then((res) => setProducts(res.data || []))
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  }, [isOpen, debouncedSearch]);

  const getPrimaryThumb = (prod) => {
    const imgs = prod.images || [];
    const primary = imgs.find((i) => i.isPrimary) || imgs[0];
    return resolveAssetUrl(primary?.url || '');
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="lg" title="Select Product from Catalog">
      <SearchBar
        value={search}
        onChange={setSearch}
        placeholder="Search product name, code, or category..."
      />

      {loading ? (
        <Loader text="Searching catalog..." />
      ) : !products.length ? (
        <p className="text-muted mt-md" style={{ fontSize: '0.86rem' }}>
          No active products match your search.
        </p>
      ) : (
        <div className="product-selector-list">
          {products.map((prod) => {
            const thumb = getPrimaryThumb(prod);
            return (
              <div key={prod._id} className="product-selector-item">
                <div className="product-selector-left">
                  <div className="product-selector-thumb">
                    {thumb ? <img src={thumb} alt={prod.productName} /> : <Package size={18} />}
                  </div>
                  <div>
                    <div style={{ fontWeight: 600 }}>
                      {prod.productName}{' '}
                      <span className="text-muted" style={{ fontSize: '0.78rem' }}>
                        ({prod.productCode})
                      </span>
                    </div>
                    <div className="text-muted" style={{ fontSize: '0.78rem' }}>
                      {prod.category || 'General'} &bull; {formatCurrency(prod.unitPrice)} /{' '}
                      {prod.unit || 'Nos'} &bull; GST {prod.gstRate ?? 18}%
                    </div>
                  </div>
                </div>
                <Button
                  size="sm"
                  onClick={() => {
                    onSelect(prod);
                    onClose();
                  }}
                >
                  <Plus size={14} />
                  <span>Add</span>
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </Modal>
  );
}

export default ProductSelectorModal;
