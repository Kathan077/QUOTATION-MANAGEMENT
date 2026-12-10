import { useCallback, useEffect, useState } from 'react';
import { Edit2, Eye, Plus, Tag, UserPlus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getApiErrorMessage } from '../../api/axiosInstance';
import { leadApi } from '../../api/leadApi';
import { userApi } from '../../api/userApi';
import Button from '../../components/common/Button';
import DataTable from '../../components/common/DataTable';
import FilterBar from '../../components/common/FilterBar';
import PageHeader from '../../components/common/PageHeader';
import Pagination from '../../components/common/Pagination';
import SearchBar from '../../components/common/SearchBar';
import Select from '../../components/common/Select';
import StatusBadge from '../../components/common/StatusBadge';
import LeadAssignModal from '../../components/leads/LeadAssignModal';
import LeadCategoryModal from '../../components/leads/LeadCategoryModal';
import LeadFormModal from '../../components/leads/LeadFormModal';
import { LEAD_CATEGORIES } from '../../config/constants';
import { PERMISSIONS } from '../../config/permissions';
import { ROUTES } from '../../config/routes';
import { useToast } from '../../context/ToastContext';
import { useDebounce } from '../../hooks/useDebounce';
import { useModal } from '../../hooks/useModal';
import { usePagination } from '../../hooks/usePagination';
import { usePermission } from '../../hooks/usePermission';
import { formatCurrency } from '../../utils/formatCurrency';
import './LeadsListPage.css';

export function LeadsListPage() {
  const { can } = usePermission();
  const { showSuccess, showError } = useToast();

  const formModal = useModal();
  const assignModal = useModal();
  const categoryModal = useModal();

  const { page, limit, total, totalPages, setPage, setTotal, resetPage } = usePagination();

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [assignedFilter, setAssignedFilter] = useState('');

  const [leads, setLeads] = useState([]);
  const [categorySummary, setCategorySummary] = useState({});
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const canCreate = can(...PERMISSIONS.LEADS.CREATE);
  const canEdit = can(...PERMISSIONS.LEADS.EDIT);
  const canAssign = can(...PERMISSIONS.LEADS.ASSIGN);

  useEffect(() => {
    userApi
      .getAssignableEmployees()
      .then((list) => setEmployees(Array.isArray(list) ? list : []))
      .catch(() => {});
  }, []);

  const fetchLeads = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit };
      if (debouncedSearch) params.search = debouncedSearch;
      if (categoryFilter) params.category = categoryFilter;
      if (assignedFilter) params.assignedTo = assignedFilter;

      const res = await leadApi.getLeads(params);
      const payload = res.data || {};
      setLeads(payload.leads || []);
      setCategorySummary(payload.categorySummary || {});
      setTotal(res.meta?.total ?? (payload.leads?.length || 0));
    } catch (err) {
      showError(getApiErrorMessage(err, 'Failed to load leads.'));
    } finally {
      setLoading(false);
    }
  }, [page, limit, debouncedSearch, categoryFilter, assignedFilter, setTotal, showError]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  const handleSaveLead = async (payload) => {
    setSaving(true);
    try {
      if (formModal.data?._id) {
        await leadApi.updateLead(formModal.data._id, payload);
        showSuccess('Lead updated successfully.');
      } else {
        await leadApi.createLead(payload);
        showSuccess('Lead created successfully.');
      }
      formModal.close();
      await fetchLeads();
    } finally {
      setSaving(false);
    }
  };

  const handleAssignLead = async (assignedTo) => {
    setSaving(true);
    try {
      await leadApi.assignLead(assignModal.data._id, assignedTo);
      showSuccess('Lead assigned successfully.');
      assignModal.close();
      await fetchLeads();
    } finally {
      setSaving(false);
    }
  };

  const handleCategoryChange = async (category, reason) => {
    setSaving(true);
    try {
      await leadApi.updateLeadCategory(categoryModal.data._id, category, reason);
      showSuccess(`Lead moved to ${category}.`);
      categoryModal.close();
      await fetchLeads();
    } finally {
      setSaving(false);
    }
  };

  const totalCategoryCount = Object.values(categorySummary).reduce(
    (sum, n) => sum + (Number(n) || 0),
    0
  );

  const columns = [
    {
      key: 'companyName',
      title: 'Lead / Company',
      render: (row) => (
        <div>
          <div style={{ fontWeight: 600 }}>{row.companyName}</div>
          <div className="text-muted" style={{ fontSize: '0.76rem' }}>
            {row.leadCode}
          </div>
        </div>
      ),
    },
    {
      key: 'contactPersonName',
      title: 'Contact',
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
      key: 'estimatedValue',
      title: 'Est. Value',
      render: (row) => formatCurrency(row.estimatedValue),
    },
    {
      key: 'category',
      title: 'Category',
      render: (row) => <StatusBadge status={row.category} />,
    },
    {
      key: 'assignedTo',
      title: 'Assigned To',
      render: (row) => row.assignedTo?.name || 'Unassigned',
    },
    {
      key: 'actions',
      title: 'Actions',
      render: (row) => (
          <div className="lead-actions-cell">
            <Link to={`${ROUTES.LEADS}/${row._id}`}>
              <Button variant="secondary" size="sm">
                <Eye size={14} />
                <span>View</span>
              </Button>
            </Link>

            {canEdit && (
              <>
                <Button variant="secondary" size="sm" onClick={() => formModal.open(row)}>
                  <Edit2 size={14} />
                  <span>Edit</span>
                </Button>
                <Button variant="secondary" size="sm" onClick={() => categoryModal.open(row)}>
                  <Tag size={14} />
                  <span>Category</span>
                </Button>
              </>
            )}

            {canAssign && (
              <Button variant="secondary" size="sm" onClick={() => assignModal.open(row)}>
                <UserPlus size={14} />
                <span>Assign</span>
              </Button>
            )}
          </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Leads"
        subtitle="Track potential customers and categorize sales potential"
        actions={
          canCreate && (
            <Button onClick={() => formModal.open(null)}>
              <Plus size={16} />
              <span>Add Lead</span>
            </Button>
          )
        }
      />

      <div className="lead-summary-pills">
        <button
          type="button"
          className={`lead-pill-btn ${categoryFilter === '' ? 'lead-pill-btn-active' : ''}`}
          onClick={() => {
            setCategoryFilter('');
            resetPage();
          }}
        >
          <span>All Leads</span>
          <span className="lead-pill-count">{totalCategoryCount}</span>
        </button>

        {LEAD_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            className={`lead-pill-btn ${categoryFilter === cat ? 'lead-pill-btn-active' : ''}`}
            onClick={() => {
              setCategoryFilter(cat);
              resetPage();
            }}
          >
            <span>{cat}</span>
            <span className="lead-pill-count">{categorySummary[cat] ?? 0}</span>
          </button>
        ))}
      </div>

      <FilterBar>
        <SearchBar
          value={search}
          onChange={(val) => {
            setSearch(val);
            resetPage();
          }}
          placeholder="Search company, contact person, mobile, or LEAD code..."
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
      </FilterBar>

      <DataTable
        columns={columns}
        data={leads}
        loading={loading}
        emptyTitle="No leads found"
        emptyDescription="Add a new lead or switch category filters."
      />

      <Pagination
        page={page}
        totalPages={totalPages}
        total={total}
        onPageChange={setPage}
      />

      <LeadFormModal
        isOpen={formModal.isOpen}
        onClose={formModal.close}
        lead={formModal.data}
        employees={employees}
        onSubmit={handleSaveLead}
        saving={saving}
      />

      <LeadAssignModal
        isOpen={assignModal.isOpen}
        onClose={assignModal.close}
        lead={assignModal.data}
        employees={employees}
        onSubmit={handleAssignLead}
        saving={saving}
      />

      <LeadCategoryModal
        isOpen={categoryModal.isOpen}
        onClose={categoryModal.close}
        lead={categoryModal.data}
        onSubmit={handleCategoryChange}
        saving={saving}
      />
    </div>
  );
}

export default LeadsListPage;
