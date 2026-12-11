import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Edit2, Eye, Package, Plus, Power } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getApiErrorMessage } from '../../api/axiosInstance';
import { productApi } from '../../api/productApi';
import Button from '../../components/common/Button';
import DataTable from '../../components/common/DataTable';
import FilterBar from '../../components/common/FilterBar';
import PageHeader from '../../components/common/PageHeader';
import Pagination from '../../components/common/Pagination';
import SearchBar from '../../components/common/SearchBar';
import Select from '../../components/common/Select';
import StatusBadge from '../../components/common/StatusBadge';
import ProductFormModal from '../../components/products/ProductFormModal';
import { PERMISSIONS } from '../../config/permissions';
import { ROUTES } from '../../config/routes';
import { resolveAssetUrl } from '../../config/env';
import { useToast } from '../../context/ToastContext';
import { useDebounce } from '../../hooks/useDebounce';
import { useModal } from '../../hooks/useModal';
import { usePagination } from '../../hooks/usePagination';
import { usePermission } from '../../hooks/usePermission';
import { formatCurrency } from '../../utils/formatCurrency';
import './ProductsListPage.css';

export function ProductsListPage() {
  const { can } = usePermission();
  const { showSuccess, showError } = useToast();
  const modal = useModal();
  const { page, limit, total, totalPages, setPage, setTotal, resetPage } = usePagination();

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const canCreate = can(...PERMISSIONS.PRODUCTS.CREATE);
  const canEdit = can(...PERMISSIONS.PRODUCTS.EDIT);

  const loadCategories = useCallback(() => {
    productApi
      .getCategories()
      .then((list) => setCategories(Array.isArray(list) ? list : []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit };
      if (debouncedSearch) params.search = debouncedSearch;
      if (categoryFilter) params.category = categoryFilter;
      if (statusFilter !== '') params.isActive = statusFilter;

      const res = await productApi.getProducts(params);
      setProducts(res.data || []);
      setTotal(res.meta?.total ?? (res.data?.length || 0));
    } catch (err) {
      showError(getApiErrorMessage(err, 'Failed to load products.'));
    } finally {
      setLoading(false);
    }
  }, [page, limit, debouncedSearch, categoryFilter, statusFilter, setTotal, showError]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const handleSaveProduct = async (payload, files = []) => {
    setSaving(true);
    try {
      let saved;
      if (modal.data?._id) {
        saved = await productApi.updateProduct(modal.data._id, payload);
        showSuccess('Product updated successfully.');
      } else {
        saved = await productApi.createProduct(payload);
        showSuccess('Product created successfully.');
      }
      if (files?.length && saved?._id) {
        await productApi.uploadProductImages(saved._id, files);
      }
      modal.close();
      loadCategories();
      await fetchProducts();
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (row) => {
    try {
      await productApi.toggleProductStatus(row._id, !row.isActive);
      showSuccess(`Product ${!row.isActive ? 'activated' : 'deactivated'}.`);
      await fetchProducts();
    } catch (err) {
      showError(getApiErrorMessage(err, 'Unable to update product status.'));
    }
  };

  const getPrimaryImage = (row) => {
    const imgs = row.images || [];
    const primary = imgs.find((i) => i.isPrimary) || imgs[0];
    return resolveAssetUrl(primary?.url || '');
  };

  const columns = [
    {
      key: 'productName',
      title: 'Product',
      render: (row) => {
        const thumbUrl = getPrimaryImage(row);
        return (
          <div className="product-thumb-cell">
            <div className="product-thumb">
              {thumbUrl ? <img src={thumbUrl} alt={row.productName} /> : <Package size={18} />}
            </div>
            <div>
              <div style={{ fontWeight: 600 }}>{row.productName}</div>
              <div className="text-muted" style={{ fontSize: '0.76rem' }}>
                {row.productCode} {row.hsnCode ? `• HSN ${row.hsnCode}` : ''}
              </div>
            </div>
          </div>
        );
      },
    },
    {
      key: 'category',
      title: 'Category',
      render: (row) => row.category || 'General',
    },
    {
      key: 'unitPrice',
      title: 'Unit Price',
      render: (row) => (
        <span style={{ fontWeight: 600 }}>
          {formatCurrency(row.unitPrice)} / {row.unit || 'Nos'}
        </span>
      ),
    },
    {
      key: 'gstRate',
      title: 'GST',
      render: (row) => `${row.gstRate ?? 18}%`,
    },
    {
      key: 'isActive',
      title: 'Status',
      render: (row) => <StatusBadge status={row.isActive ? 'Active' : 'Inactive'} />,
    },
    {
      key: 'actions',
      title: 'Actions',
      render: (row) => (
        <div className="product-actions-cell">
          <Link to={`${ROUTES.PRODUCTS}/${row._id}`}>
            <Button variant="secondary" size="sm">
              <Eye size={14} />
              <span>View</span>
            </Button>
          </Link>

          {canEdit && (
            <>
              <Button variant="secondary" size="sm" onClick={() => modal.open(row)}>
                <Edit2 size={14} />
                <span>Edit</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => handleToggleStatus(row)}
                style={{
                  color: row.isActive ? 'var(--color-danger)' : 'var(--color-success)',
                }}
              >
                {row.isActive ? <Power size={14} /> : <CheckCircle2 size={14} />}
                <span>{row.isActive ? 'Deactivate' : 'Activate'}</span>
              </Button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Products"
        subtitle="Centralized product catalog, technical specifications, pricing, and photographs"
        actions={
          canCreate && (
            <Button onClick={() => modal.open(null)}>
              <Plus size={16} />
              <span>Add Product</span>
            </Button>
          )
        }
      />

      <FilterBar>
        <SearchBar
          value={search}
          onChange={(val) => {
            setSearch(val);
            resetPage();
          }}
          placeholder="Search product name, code, HSN, or description..."
        />
        <div className="filter-bar-item">
          <Select
            name="category"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              resetPage();
            }}
            placeholder="All Categories"
            options={categories}
          />
        </div>
        <div className="filter-bar-item">
          <Select
            name="isActive"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              resetPage();
            }}
            placeholder="All Statuses"
            options={[
              { value: 'true', label: 'Active' },
              { value: 'false', label: 'Inactive' },
            ]}
          />
        </div>
      </FilterBar>

      <DataTable
        columns={columns}
        data={products}
        loading={loading}
        emptyTitle="No products found"
        emptyDescription="Add your first product to the catalog or clear filters."
      />

      <Pagination
        page={page}
        totalPages={totalPages}
        total={total}
        onPageChange={setPage}
      />

      <ProductFormModal
        isOpen={modal.isOpen}
        onClose={modal.close}
        product={modal.data}
        onSubmit={handleSaveProduct}
        saving={saving}
      />
    </div>
  );
}

export default ProductsListPage;
