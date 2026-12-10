import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Edit2, Eye, Plus, Power } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getApiErrorMessage } from '../../api/axiosInstance';
import { customerApi } from '../../api/customerApi';
import { userApi } from '../../api/userApi';
import Button from '../../components/common/Button';
import DataTable from '../../components/common/DataTable';
import FilterBar from '../../components/common/FilterBar';
import PageHeader from '../../components/common/PageHeader';
import Pagination from '../../components/common/Pagination';
import SearchBar from '../../components/common/SearchBar';
import Select from '../../components/common/Select';
import StatusBadge from '../../components/common/StatusBadge';
import CustomerFormModal from '../../components/customers/CustomerFormModal';
import { PERMISSIONS } from '../../config/permissions';
import { ROUTES } from '../../config/routes';
import { useToast } from '../../context/ToastContext';
import { useDebounce } from '../../hooks/useDebounce';
import { useModal } from '../../hooks/useModal';
import { usePagination } from '../../hooks/usePagination';
import { usePermission } from '../../hooks/usePermission';
import './CustomersListPage.css';

export function CustomersListPage() {
  const { can } = usePermission();
  const { showSuccess, showError } = useToast();
  const modal = useModal();
  const { page, limit, total, totalPages, setPage, setTotal, resetPage } = usePagination();

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const [statusFilter, setStatusFilter] = useState('');
  const [assignedFilter, setAssignedFilter] = useState('');

  const [customers, setCustomers] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const canCreate = can(...PERMISSIONS.CUSTOMERS.CREATE);
  const canEdit = can(...PERMISSIONS.CUSTOMERS.EDIT);

  useEffect(() => {
    userApi
      .getAssignableEmployees()
      .then((list) => setEmployees(Array.isArray(list) ? list : []))
      .catch(() => {});
  }, []);

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit };
      if (debouncedSearch) params.search = debouncedSearch;
      if (statusFilter !== '') params.isActive = statusFilter;
      if (assignedFilter) params.assignedTo = assignedFilter;

      const res = await customerApi.getCustomers(params);
      setCustomers(res.data || []);
      setTotal(res.meta?.total ?? (res.data?.length || 0));
    } catch (err) {
      showError(getApiErrorMessage(err, 'Failed to load customers.'));
    } finally {
      setLoading(false);
    }
  }, [page, limit, debouncedSearch, statusFilter, assignedFilter, setTotal, showError]);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  const handleSaveCustomer = async (payload) => {
    setSaving(true);
    try {
      if (modal.data?._id) {
        await customerApi.updateCustomer(modal.data._id, payload);
        showSuccess('Customer updated successfully.');
      } else {
        await customerApi.createCustomer(payload);
        showSuccess('Customer created successfully.');
      }
      modal.close();
      await fetchCustomers();
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (row) => {
    try {
      await customerApi.toggleCustomerStatus(row._id, !row.isActive);
      showSuccess(`Customer ${!row.isActive ? 'activated' : 'deactivated'}.`);
      await fetchCustomers();
    } catch (err) {
      showError(getApiErrorMessage(err, 'Unable to update customer status.'));
    }
  };

  const columns = [
    {
      key: 'companyName',
      title: 'Company',
      render: (row) => (
        <div>
          <div style={{ fontWeight: 600 }}>{row.companyName}</div>
          <div className="text-muted" style={{ fontSize: '0.76rem' }}>
            {row.customerCode}
          </div>
        </div>
      ),
    },
    {
      key: 'contactPersonName',
      title: 'Contact Person',
      render: (row) => (
        <div>
          <div>{row.contactPersonName}</div>
          <div className="text-muted" style={{ fontSize: '0.76rem' }}>
            {row.mobile}
          </div>
        </div>
      ),
    },
    {
      key: 'city',
      title: 'Location',
      render: (row) =>
        [row.address?.city, row.address?.state].filter(Boolean).join(', ') || '—',
    },
    {
      key: 'assignedTo',
      title: 'Assigned To',
      render: (row) => row.assignedTo?.name || 'Unassigned',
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
        <div className="customer-actions-cell">
          <Link to={`${ROUTES.CUSTOMERS}/${row._id}`}>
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
                title={row.isActive ? 'Deactivate customer' : 'Activate customer'}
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
        title="Customers"
        subtitle="Centralized customer directory, GST details, quotation history, and follow-ups"
        actions={
          canCreate && (
            <Button onClick={() => modal.open(null)}>
              <Plus size={16} />
              <span>Add Customer</span>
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
          placeholder="Search company, contact person, mobile, or code..."
        />
        <div className="filter-bar-item">
          <Select
            name="assignedTo"
            value={assignedFilter}
            onChange={(e) => {
              setAssignedFilter(e.target.value);
              resetPage();
            }}
            placeholder="All Employees"
            options={employees.map((emp) => ({ value: emp._id, label: emp.name }))}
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
        data={customers}
        loading={loading}
        emptyTitle="No customers found"
        emptyDescription="Add your first customer or adjust your search filters."
      />

      <Pagination
        page={page}
        totalPages={totalPages}
        total={total}
        onPageChange={setPage}
      />

      <CustomerFormModal
        isOpen={modal.isOpen}
        onClose={modal.close}
        customer={modal.data}
        employees={employees}
        onSubmit={handleSaveCustomer}
        saving={saving}
      />
    </div>
  );
}

export default CustomersListPage;
