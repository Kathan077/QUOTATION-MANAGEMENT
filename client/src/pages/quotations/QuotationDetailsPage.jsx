import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  CalendarPlus,
  Download,
  Edit2,
  Eye,
  GitBranch,
  Printer,
  RefreshCw,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { getApiErrorMessage } from '../../api/axiosInstance';
import { followUpApi } from '../../api/followUpApi';
import { quotationApi } from '../../api/quotationApi';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import Loader from '../../components/common/Loader';
import PageHeader from '../../components/common/PageHeader';
import FollowUpHistoryTimeline from '../../components/followups/FollowUpHistoryTimeline';
import FollowUpScheduleModal from '../../components/followups/FollowUpScheduleModal';
import QuotationActivityTimeline from '../../components/quotations/QuotationActivityTimeline';
import QuotationDocumentPreview from '../../components/quotations/QuotationDocumentPreview';
import QuotationRevisionList from '../../components/quotations/QuotationRevisionList';
import QuotationStatusModal from '../../components/quotations/QuotationStatusModal';
import { PERMISSIONS } from '../../config/permissions';
import { ROUTES } from '../../config/routes';
import { useNotifications } from '../../context/NotificationContext';
import { useToast } from '../../context/ToastContext';
import { useModal } from '../../hooks/useModal';
import { usePermission } from '../../hooks/usePermission';
import './QuotationDetailsPage.css';

export function QuotationDetailsPage() {
  const { id } = useParams();
  const { can } = usePermission();
  const { showSuccess, showError } = useToast();
  const { refreshSummary } = useNotifications();
  const statusModal = useModal();
  const followUpModal = useModal();

  const [quotation, setQuotation] = useState(null);
  const [revisions, setRevisions] = useState([]);
  const [followUps, setFollowUps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingStatus, setSavingStatus] = useState(false);
  const [savingFollowUp, setSavingFollowUp] = useState(false);
  const [pdfAction, setPdfAction] = useState(null);

  const canEdit = can(...PERMISSIONS.QUOTATIONS.EDIT);
  const canRevise = can(...PERMISSIONS.QUOTATIONS.REVISE);
  const canChangeStatus = can(...PERMISSIONS.QUOTATIONS.CHANGE_STATUS);
  const canPdf = can(...PERMISSIONS.QUOTATIONS.DOWNLOAD_PDF);
  const canScheduleFollowUp = can(...PERMISSIONS.FOLLOW_UPS.CREATE);

  const loadQuotation = useCallback(async () => {
    setLoading(true);
    try {
      const [qData, revData, fuHist] = await Promise.all([
        quotationApi.getQuotationById(id),
        quotationApi.getRevisions(id).catch(() => []),
        followUpApi.getQuotationHistory(id).catch(() => ({ followUps: [] })),
      ]);
      setQuotation(qData);
      setRevisions(Array.isArray(revData) ? revData : []);
      setFollowUps(Array.isArray(fuHist?.followUps) ? fuHist.followUps : []);
    } catch (err) {
      showError(getApiErrorMessage(err, 'Failed to load quotation details.'));
    } finally {
      setLoading(false);
    }
  }, [id, showError]);

  useEffect(() => {
    loadQuotation();
  }, [loadQuotation]);

  const handleStatusUpdate = async (status, remarks) => {
    setSavingStatus(true);
    try {
      await quotationApi.updateStatus(id, status, remarks);
      showSuccess(`Quotation status updated to ${status}.`);
      statusModal.close();
      await loadQuotation();
    } finally {
      setSavingStatus(false);
    }
  };

  const handleScheduleFollowUp = async (payload) => {
    setSavingFollowUp(true);
    try {
      await followUpApi.scheduleFollowUp(payload);
      showSuccess('Follow-up scheduled for this quotation.');
      followUpModal.close();
      await Promise.all([loadQuotation(), refreshSummary()]);
    } finally {
      setSavingFollowUp(false);
    }
  };

  const handlePdf = async (inline = false) => {
    setPdfAction(inline ? 'preview' : 'download');
    try {
      const blob = await quotationApi.fetchPdfBlob(id, inline);
      const url = URL.createObjectURL(blob);
      if (inline) {
        window.open(url, '_blank', 'noopener,noreferrer');
      } else {
        const link = document.createElement('a');
        link.href = url;
        link.download = `${(quotation?.quotationNumber || 'quotation').replace(/[/\\]/g, '-')}.pdf`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      showError(getApiErrorMessage(err, 'Unable to generate PDF.'));
    } finally {
      setPdfAction(null);
    }
  };

  const handlePrint = async () => {
    setPdfAction('print');
    try {
      const blob = await quotationApi.fetchPdfBlob(id, true);
      const url = URL.createObjectURL(blob);
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      iframe.src = url;

      const cleanup = () => {
        setTimeout(() => {
          iframe.remove();
          URL.revokeObjectURL(url);
        }, 60000);
      };

      iframe.onload = () => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } catch {
          window.open(url, '_blank', 'noopener,noreferrer');
        } finally {
          cleanup();
        }
      };

      document.body.appendChild(iframe);
    } catch (err) {
      showError(getApiErrorMessage(err, 'Unable to prepare quotation for printing.'));
    } finally {
      setPdfAction(null);
    }
  };

  if (loading) return <Loader text="Loading quotation details..." />;

  if (!quotation) {
    return (
      <Card>
        <p className="text-danger">Quotation not found.</p>
        <div className="mt-sm">
          <Link to={ROUTES.QUOTATIONS}>
            <Button size="sm">Back to Quotations</Button>
          </Link>
        </div>
      </Card>
    );
  }

  return (
    <div>
      <PageHeader
        title={`${quotation.quotationNumber} (${quotation.revisionNumber || 'R0'})`}
        subtitle={
          quotation.customerSnapshot?.companyName ||
          (quotation.customerId || quotation.customer)?.companyName ||
          'Quotation Details'
        }
        actions={
          <>
            <Link to={ROUTES.QUOTATIONS}>
              <Button variant="secondary">
                <ArrowLeft size={16} />
                <span>Back</span>
              </Button>
            </Link>

            {canEdit && quotation.status === 'Draft' && (
              <Link to={`${ROUTES.QUOTATIONS}/${id}/edit`}>
                <Button variant="secondary">
                  <Edit2 size={15} />
                  <span>Edit Draft</span>
                </Button>
              </Link>
            )}

            {canRevise && quotation.isLatestRevision && quotation.status !== 'Draft' && (
              <Link to={`${ROUTES.QUOTATIONS}/${id}/revise`}>
                <Button variant="secondary">
                  <GitBranch size={15} />
                  <span>Revise</span>
                </Button>
              </Link>
            )}

            {canChangeStatus && (
              <Button variant="secondary" onClick={() => statusModal.open(quotation)}>
                <RefreshCw size={15} />
                <span>Change Status</span>
              </Button>
            )}

            {canScheduleFollowUp && (
              <Button variant="secondary" onClick={() => followUpModal.open(quotation)}>
                <CalendarPlus size={15} />
                <span>Schedule Follow-up</span>
              </Button>
            )}

            {canPdf && (
              <>
                <Button
                  variant="secondary"
                  loading={pdfAction === 'preview'}
                  disabled={Boolean(pdfAction)}
                  onClick={() => handlePdf(true)}
                >
                  <Eye size={15} />
                  <span>Preview</span>
                </Button>
                <Button
                  variant="secondary"
                  loading={pdfAction === 'print'}
                  disabled={Boolean(pdfAction)}
                  onClick={handlePrint}
                >
                  <Printer size={15} />
                  <span>Print</span>
                </Button>
                <Button
                  loading={pdfAction === 'download'}
                  disabled={Boolean(pdfAction)}
                  onClick={() => handlePdf(false)}
                >
                  <Download size={15} />
                  <span>Download PDF</span>
                </Button>
              </>
            )}
          </>
        }
      />

      <QuotationDocumentPreview quotation={quotation} />

      <div className="qtn-details-grid">
        <QuotationRevisionList revisions={revisions} currentId={id} />
        <QuotationActivityTimeline statusHistory={quotation.statusHistory} />
      </div>

      <FollowUpHistoryTimeline followUps={followUps} />

      <QuotationStatusModal
        isOpen={statusModal.isOpen}
        onClose={statusModal.close}
        quotation={quotation}
        onSubmit={handleStatusUpdate}
        saving={savingStatus}
      />

      <FollowUpScheduleModal
        isOpen={followUpModal.isOpen}
        onClose={followUpModal.close}
        onSubmit={handleScheduleFollowUp}
        saving={savingFollowUp}
        initialCustomerId={
          quotation.customerId?._id ||
          quotation.customerId ||
          quotation.customer?._id ||
          quotation.customer ||
          ''
        }
        initialQuotationId={quotation._id}
      />
    </div>
  );
}

export default QuotationDetailsPage;
