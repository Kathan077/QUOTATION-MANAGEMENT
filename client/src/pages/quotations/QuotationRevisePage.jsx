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
import './QuotationRevisePage.css';

export function QuotationRevisePage() {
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
      showError(getApiErrorMessage(err, 'Failed to load quotation for revision.'));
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
      const revised = await quotationApi.reviseQuotation(id, payload);
      showSuccess(
        `Revision ${revised.quotationNumber} (${revised.revisionNumber}) created.`
      );
      navigate(`${ROUTES.QUOTATIONS}/${revised._id}`);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loader text="Loading quotation for revision..." />;

  if (!quotation) {
    return (
      <Card>
        <p className="text-danger">Quotation not found.</p>
      </Card>
    );
  }

  return (
    <div>
      <PageHeader
        title={`Revise Quotation: ${quotation.quotationNumber} (${quotation.revisionNumber || 'R0'})`}
        subtitle="Creates a new linked revision while preserving previous versions"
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
        mode="revise"
        initialQuotation={quotation}
        onSubmit={handleSubmit}
        onCancel={() => navigate(`${ROUTES.QUOTATIONS}/${id}`)}
        saving={saving}
      />
    </div>
  );
}

export default QuotationRevisePage;
