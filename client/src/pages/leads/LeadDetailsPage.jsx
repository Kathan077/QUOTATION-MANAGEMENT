import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Edit2, Tag, UserPlus } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { getApiErrorMessage } from '../../api/axiosInstance';
import { leadApi } from '../../api/leadApi';
import { userApi } from '../../api/userApi';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import Loader from '../../components/common/Loader';
import PageHeader from '../../components/common/PageHeader';
import StatusBadge from '../../components/common/StatusBadge';
import LeadAssignModal from '../../components/leads/LeadAssignModal';
import LeadCategoryModal from '../../components/leads/LeadCategoryModal';
import LeadFormModal from '../../components/leads/LeadFormModal';
import LeadTimeline from '../../components/leads/LeadTimeline';
import { PERMISSIONS } from '../../config/permissions';
import { ROUTES } from '../../config/routes';
import { useToast } from '../../context/ToastContext';
import { useModal } from '../../hooks/useModal';
import { usePermission } from '../../hooks/usePermission';
import { formatCurrency } from '../../utils/formatCurrency';
import './LeadDetailsPage.css';

export function LeadDetailsPage() {
  const { id } = useParams();
  const { can } = usePermission();
  const { showSuccess, showError } = useToast();

  const formModal = useModal();
  const assignModal = useModal();
  const categoryModal = useModal();

  const [lead, setLead] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const canEdit = can(...PERMISSIONS.LEADS.EDIT);
  const canAssign = can(...PERMISSIONS.LEADS.ASSIGN);

  const loadLead = useCallback(async () => {
    setLoading(true);
    try {
      const data = await leadApi.getLeadById(id);
      setLead(data);
    } catch (err) {
      showError(getApiErrorMessage(err, 'Failed to load lead details.'));
    } finally {
      setLoading(false);
    }
  }, [id, showError]);

  useEffect(() => {
    loadLead();
    userApi
      .getAssignableEmployees()
      .then((list) => setEmployees(Array.isArray(list) ? list : []))
      .catch(() => {});
  }, [loadLead]);

  const handleUpdate = async (payload) => {
    setSaving(true);
    try {
      await leadApi.updateLead(id, payload);
      showSuccess('Lead updated successfully.');
      formModal.close();
      await loadLead();
    } finally {
      setSaving(false);
    }
  };

  const handleAssign = async (assignedTo) => {
    setSaving(true);
    try {
      await leadApi.assignLead(id, assignedTo);
      showSuccess('Lead assigned successfully.');
      assignModal.close();
      await loadLead();
    } finally {
      setSaving(false);
    }
  };

  const handleCategory = async (category, reason) => {
    setSaving(true);
    try {
      await leadApi.updateLeadCategory(id, category, reason);
      showSuccess(`Lead moved to ${category}.`);
      categoryModal.close();
      await loadLead();
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <Loader text="Loading lead details..." />;
  }

  if (!lead) {
    return (
      <Card>
        <p className="text-danger">Lead not found.</p>
        <div className="mt-sm">
          <Link to={ROUTES.LEADS}>
            <Button size="sm">Back to Leads</Button>
          </Link>
        </div>
      </Card>
    );
  }

  const addr = lead.address || {};
  const locationText = [addr.line1, addr.city, addr.state, addr.pincode]
    .filter(Boolean)
    .join(', ');

  return (
    <div>
      <PageHeader
        title={lead.companyName}
        subtitle={`Lead Code: ${lead.leadCode || '—'}`}
        actions={
          <>
            <Link to={ROUTES.LEADS}>
              <Button variant="secondary">
                <ArrowLeft size={16} />
                <span>Back</span>
              </Button>
            </Link>
            {canEdit && (
              <>
                <Button variant="secondary" onClick={() => formModal.open(lead)}>
                  <Edit2 size={15} />
                  <span>Edit</span>
                </Button>
                <Button variant="secondary" onClick={() => categoryModal.open(lead)}>
                  <Tag size={15} />
                  <span>Category</span>
                </Button>
              </>
            )}
            {canAssign && (
              <Button variant="secondary" onClick={() => assignModal.open(lead)}>
                <UserPlus size={15} />
                <span>Assign</span>
              </Button>
            )}
          </>
        }
      />

      <Card
        title="Lead Overview"
        actions={<StatusBadge status={lead.category} />}
        className="mb-md"
      >
        <div className="lead-detail-grid">
          <div>
            <div className="lead-detail-label">Contact Person</div>
            <div className="lead-detail-value">{lead.contactPersonName}</div>
          </div>
          <div>
            <div className="lead-detail-label">Mobile / Email</div>
            <div className="lead-detail-value">
              {lead.mobile} {lead.email ? `• ${lead.email}` : ''}
            </div>
          </div>
          <div>
            <div className="lead-detail-label">Estimated Value</div>
            <div className="lead-detail-value">{formatCurrency(lead.estimatedValue)}</div>
          </div>
          <div>
            <div className="lead-detail-label">Source</div>
            <div className="lead-detail-value">{lead.source || '—'}</div>
          </div>
          <div>
            <div className="lead-detail-label">Assigned Employee</div>
            <div className="lead-detail-value">{lead.assignedTo?.name || 'Unassigned'}</div>
          </div>
          <div>
            <div className="lead-detail-label">Location</div>
            <div className="lead-detail-value">{locationText || '—'}</div>
          </div>
          {lead.requirementSummary && (
            <div style={{ gridColumn: '1 / -1' }}>
              <div className="lead-detail-label">Requirement Summary</div>
              <div className="lead-detail-value" style={{ fontWeight: 400 }}>
                {lead.requirementSummary}
              </div>
            </div>
          )}
          {lead.notes && (
            <div style={{ gridColumn: '1 / -1' }}>
              <div className="lead-detail-label">Notes</div>
              <div className="lead-detail-value" style={{ fontWeight: 400 }}>
                {lead.notes}
              </div>
            </div>
          )}
        </div>
      </Card>

      <LeadTimeline history={lead.categoryHistory} />

      <LeadFormModal
        isOpen={formModal.isOpen}
        onClose={formModal.close}
        lead={lead}
        employees={employees}
        onSubmit={handleUpdate}
        saving={saving}
      />
      <LeadAssignModal
        isOpen={assignModal.isOpen}
        onClose={assignModal.close}
        lead={lead}
        employees={employees}
        onSubmit={handleAssign}
        saving={saving}
      />
      <LeadCategoryModal
        isOpen={categoryModal.isOpen}
        onClose={categoryModal.close}
        lead={lead}
        onSubmit={handleCategory}
        saving={saving}
      />
    </div>
  );
}

export default LeadDetailsPage;
