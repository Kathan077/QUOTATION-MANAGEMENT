import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getApiErrorMessage } from '../../api/axiosInstance';
import { quotationApi } from '../../api/quotationApi';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import Loader from '../../components/common/Loader';
import PageHeader from '../../components/common/PageHeader';
import QuotationForm from '../../components/quotations/QuotationForm';
import { ROUTES } from '../../config/routes';
import { useToast } from '../../context/ToastContext';
import './QuotationEditPage.css';

export function QuotationEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showSuccess, showError } = useToast();

  const [quotation, setQuotation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadQuotation = useCallback(async () => {
    setLoading(true);
    try {
      const data = await quotationApi.getQuotationById(id);
      setQuotation(data);
    } catch (err) {
      showError(getApiErrorMessage(err, 'Failed to load quotation.'));
    } finally {
      setLoading(false);
    }
  }, [id, showError]);

  useEffect(() => {
    loadQuotation();
  }, [loadQuotation]);

  const handleSubmit = async (payload) => {
    setSaving(true);
    try {
      const updated = await quotationApi.updateQuotation(id, payload);
      showSuccess(`Draft ${updated.quotationNumber} updated.`);
      navigate(`${ROUTES.QUOTATIONS}/${updated._id}`);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loader text="Loading draft quotation..." />;

  if (!quotation) {
    return (
      <Card>
        <p className="text-danger">Quotation not found.</p>
      </Card>
    );
  }

  if (quotation.status !== 'Draft') {
    return (
      <Card title="Draft Only">
        <p className="text-muted mb-md">
          Only <strong>Draft</strong> quotations can be edited in place. Create a new revision instead.
        </p>
        <Link to={`${ROUTES.QUOTATIONS}/${id}/revise`}>
          <Button>Create Revision</Button>
        </Link>
      </Card>
    );
  }

  return (
    <div>
      <PageHeader
        title={`Edit Draft: ${quotation.quotationNumber}`}
        subtitle="Modify items, discounts, taxes, and terms before sending"
        actions={
          <Link to={`${ROUTES.QUOTATIONS}/${id}`}>
            <Button variant="secondary">
              <ArrowLeft size={16} />
              <span>Back</span>
            </Button>
          </Link>
        }
      />

      <QuotationForm
        mode="edit"
        initialQuotation={quotation}
        onSubmit={handleSubmit}
        onCancel={() => navigate(`${ROUTES.QUOTATIONS}/${id}`)}
        saving={saving}
      />
    </div>
  );
}

export default QuotationEditPage;
