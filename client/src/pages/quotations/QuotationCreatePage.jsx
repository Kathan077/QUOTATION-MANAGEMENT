import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { quotationApi } from '../../api/quotationApi';
import Button from '../../components/common/Button';
import PageHeader from '../../components/common/PageHeader';
import QuotationForm from '../../components/quotations/QuotationForm';
import { ROUTES } from '../../config/routes';
import { useToast } from '../../context/ToastContext';
import './QuotationCreatePage.css';

export function QuotationCreatePage() {
  const navigate = useNavigate();
  const { showSuccess } = useToast();
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (payload) => {
    setSaving(true);
    try {
      const created = await quotationApi.createQuotation(payload);
      showSuccess(`Quotation ${created.quotationNumber} created.`);
      navigate(`${ROUTES.QUOTATIONS}/${created._id}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="New Quotation"
        subtitle="Select a customer, add products from the catalog, and generate a quotation"
        actions={
          <Link to={ROUTES.QUOTATIONS}>
            <Button variant="secondary">
              <ArrowLeft size={16} />
              <span>Back</span>
            </Button>
          </Link>
        }
      />

      <QuotationForm
        mode="create"
        onSubmit={handleSubmit}
        onCancel={() => navigate(ROUTES.QUOTATIONS)}
        saving={saving}
      />
    </div>
  );
}

export default QuotationCreatePage;
