import { useCallback, useEffect, useState } from 'react';
import { Edit2, Plus, Shield, UserCheck, UserX } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getApiErrorMessage } from '../../api/axiosInstance';
import { userApi } from '../../api/userApi';
import Button from '../../components/common/Button';
import DataTable from '../../components/common/DataTable';
import FilterBar from '../../components/common/FilterBar';
import PageHeader from '../../components/common/PageHeader';
import Pagination from '../../components/common/Pagination';
import SearchBar from '../../components/common/SearchBar';
import Select from '../../components/common/Select';
import StatusBadge from '../../components/common/StatusBadge';
import UserFormModal from '../../components/users/UserFormModal';
import { ROUTES } from '../../config/routes';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../hooks/useAuth';
import { useDebounce } from '../../hooks/useDebounce';
import { useModal } from '../../hooks/useModal';
import { usePagination } from '../../hooks/usePagination';
import { formatDate } from '../../utils/formatDate';
import './UsersListPage.css';

export function UsersListPage() {
  const { user: currentUser } = useAuth();
  const { showSuccess, showError } = useToast();
  const modal = useModal();
  const { page, limit, total, totalPages, setPage, setTotal, resetPage } = usePagination();

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit };
      if (debouncedSearch) params.search = debouncedSearch;
      if (roleFilter) params.role = roleFilter;
      if (statusFilter !== '') params.isActive = statusFilter;

      const res = await userApi.getUsers(params);
      setUsers(res.data || []);
      setTotal(res.meta?.total ?? (res.data?.length || 0));
    } catch (err) {
      showError(getApiErrorMessage(err, 'Failed to load users.'));
    } finally {
      setLoading(false);
    }
  }, [page, limit, debouncedSearch, roleFilter, statusFilter, setTotal, showError]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleSaveUser = async (payload) => {
    setSaving(true);
    try {
      if (modal.data?._id) {
        await userApi.updateUser(modal.data._id, payload);
        showSuccess('User account updated.');
      } else {
        await userApi.createUser(payload);
        showSuccess('User account created.');
      }
      modal.close();
      await fetchUsers();
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (row) => {
    try {
      await userApi.toggleUserStatus(row._id, !row.isActive);
      showSuccess(`User ${!row.isActive ? 'activated' : 'deactivated'}.`);
      await fetchUsers();
    } catch (err) {
      showError(getApiErrorMessage(err, 'Unable to update user status.'));
    }
  };

  const columns = [
    {
      key: 'name',
      title: 'Employee',
      render: (row) => (
        <div>
          <div style={{ fontWeight: 600 }}>{row.name}</div>
          <div className="text-muted" style={{ fontSize: '0.76rem' }}>
            {row.email}
          </div>
        </div>
      ),
    },
    {
      key: 'designation',
      title: 'Designation',
      render: (row) => row.designation || '—',
    },
    {
      key: 'role',
      title: 'Role',
      render: (row) => (
        <span style={{ textTransform: 'capitalize', fontWeight: 600 }}>{row.role}</span>
      ),
    },
    {
      key: 'isActive',
      title: 'Status',
      render: (row) => <StatusBadge status={row.isActive ? 'Active' : 'Inactive'} />,
    },
    {
      key: 'lastLoginAt',
      title: 'Last Login',
      render: (row) => formatDate(row.lastLoginAt),
    },
    {
      key: 'actions',
      title: 'Actions',
      render: (row) => (
        <div className="users-actions-cell">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => modal.open(row)}
            title="Edit user"
          >
            <Edit2 size={14} />
            <span>Edit</span>
          </Button>

          <Link to={`${ROUTES.USERS}/${row._id}`}>
            <Button variant="secondary" size="sm" title="Manage permissions">
              <Shield size={14} />
              <span>Permissions</span>
            </Button>
          </Link>

          {row._id !== currentUser?._id && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => handleToggleStatus(row)}
              title={row.isActive ? 'Deactivate user' : 'Activate user'}
              style={{
                color: row.isActive ? 'var(--color-danger)' : 'var(--color-success)',
              }}
            >
              {row.isActive ? <UserX size={14} /> : <UserCheck size={14} />}
              <span>{row.isActive ? 'Deactivate' : 'Activate'}</span>
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Users & Access Control"
        subtitle="Create employee accounts, reset passwords, and manage granular RBAC permissions"
        actions={
          <Button onClick={() => modal.open(null)}>
            <Plus size={16} />
            <span>Add User</span>
          </Button>
        }
      />

      <FilterBar>
        <SearchBar
          value={search}
          onChange={(val) => {
            setSearch(val);
            resetPage();
          }}
          placeholder="Search by name, email, or designation..."
        />
        <div className="filter-bar-item">
          <Select
            name="role"
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              resetPage();
            }}
            placeholder="All Roles"
            options={[
              { value: 'admin', label: 'Administrator' },
              { value: 'employee', label: 'Employee' },
            ]}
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
        data={users}
        loading={loading}
        emptyTitle="No users found"
        emptyDescription="Try clearing your filters or create a new employee account."
      />

      <Pagination
        page={page}
        totalPages={totalPages}
        total={total}
        onPageChange={setPage}
      />

      <UserFormModal
        isOpen={modal.isOpen}
        onClose={modal.close}
        user={modal.data}
        onSubmit={handleSaveUser}
        saving={saving}
      />
    </div>
  );
}

export default UsersListPage;
