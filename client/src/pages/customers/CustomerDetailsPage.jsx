import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, CalendarCheck2, Edit2, FileText } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { getApiErrorMessage } from '../../api/axiosInstance';
import { customerApi } from '../../api/customerApi';
import { userApi } from '../../api/userApi';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import Loader from '../../components/common/Loader';
import PageHeader from '../../components/common/PageHeader';
import Tabs from '../../components/common/Tabs';
import CustomerFollowUpList from '../../components/customers/CustomerFollowUpList';
import CustomerFormModal from '../../components/customers/CustomerFormModal';
import CustomerProfileCard from '../../components/customers/CustomerProfileCard';
import CustomerQuotationList from '../../components/customers/CustomerQuotationList';
import { PERMISSIONS } from '../../config/permissions';
import { ROUTES } from '../../config/routes';
import { useToast } from '../../context/ToastContext';
import { useModal } from '../../hooks/useModal';
import { usePermission } from '../../hooks/usePermission';
import './CustomerDetailsPage.css';

const DETAIL_TABS = [
  { id: 'quotations', label: 'Quotation History', icon: FileText },
  { id: 'followups', label: 'Follow-up History', icon: CalendarCheck2 },
];

export function CustomerDetailsPage() {
  const { id } = useParams();
  const { can } = usePermission();
  const { showSuccess, showError } = useToast();
  const modal = useModal();

  const [customer, setCustomer] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [quotations, setQuotations] = useState([]);
  const [followUps, setFollowUps] = useState([]);
  const [activeTab, setActiveTab] = useState('quotations');
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const canEdit = can(...PERMISSIONS.CUSTOMERS.EDIT);

  const loadCustomer = useCallback(async () => {
    setLoading(true);
    try {
      const data = await customerApi.getCustomerById(id);
      setCustomer(data);
    } catch (err) {
      showError(getApiErrorMessage(err, 'Failed to load customer details.'));
    } finally {
      setLoading(false);
    }
  }, [id, showError]);

  const loadHistories = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const [qRes, fRes] = await Promise.all([
        customerApi.getCustomerQuotations(id),
        customerApi.getCustomerFollowUps(id),
      ]);
      setQuotations(qRes.data || []);
      setFollowUps(fRes.data || []);
    } catch {
      // Handled gracefully with empty state
    } finally {
      setHistoryLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadCustomer();
    loadHistories();
    if (canEdit) {
      userApi
        .getAssignableEmployees()
        .then((list) => setEmployees(Array.isArray(list) ? list : []))
        .catch(() => {});
    }
  }, [loadCustomer, loadHistories, canEdit]);

  const handleUpdate = async (payload) => {
    setSaving(true);
    try {
      const updated = await customerApi.updateCustomer(id, payload);
      setCustomer(updated);
      showSuccess('Customer updated successfully.');
      modal.close();
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <Loader text="Loading customer profile..." />;
  }

  if (!customer) {
    return (
      <Card>
        <p className="text-danger">Customer not found.</p>
        <div className="mt-sm">
          <Link to={ROUTES.CUSTOMERS}>
            <Button size="sm">Back to Customers</Button>
          </Link>
        </div>
      </Card>
    );
  }

  return (
    <div>
      <PageHeader
        title={customer.companyName}
        subtitle={`Customer Code: ${customer.customerCode || '—'}`}
        actions={
          <>
            <Link to={ROUTES.CUSTOMERS}>
              <Button variant="secondary">
                <ArrowLeft size={16} />
                <span>Back</span>
              </Button>
            </Link>
            {canEdit && (
              <Button onClick={() => modal.open(customer)}>
                <Edit2 size={16} />
                <span>Edit Customer</span>
              </Button>
            )}
          </>
        }
      />

      <CustomerProfileCard customer={customer} />

      <Tabs tabs={DETAIL_TABS} activeTab={activeTab} onChange={setActiveTab} />

      {activeTab === 'quotations' ? (
        <CustomerQuotationList quotations={quotations} loading={historyLoading} />
      ) : (
        <CustomerFollowUpList followUps={followUps} loading={historyLoading} />
      )}

      <CustomerFormModal
        isOpen={modal.isOpen}
        onClose={modal.close}
        customer={customer}
        employees={employees}
        onSubmit={handleUpdate}
        saving={saving}
      />
    </div>
  );
}

export default CustomerDetailsPage;
