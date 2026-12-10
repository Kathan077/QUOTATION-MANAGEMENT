import { formatCurrency } from '../../utils/formatCurrency';
import { formatDate } from '../../utils/formatDate';
import Card from '../common/Card';
import DataTable from '../common/DataTable';
import StatusBadge from '../common/StatusBadge';
import './QuotationDocumentPreview.css';

export function QuotationDocumentPreview({ quotation }) {
  if (!quotation) return null;

  const cust = quotation.customerSnapshot || quotation.customerId || quotation.customer || {};

  const itemColumns = [
    {
      key: 'productName',
      title: 'Item',
      render: (row) => (
        <div>
          <div style={{ fontWeight: 600 }}>{row.productName}</div>
          {row.productCode && (
            <div className="text-muted" style={{ fontSize: '0.75rem' }}>
              {row.productCode} {row.hsnCode ? `• HSN ${row.hsnCode}` : ''}
            </div>
          )}
          {row.description && (
            <div className="text-muted" style={{ fontSize: '0.78rem', marginTop: '0.2rem' }}>
              {row.description}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'quantity',
      title: 'Qty',
      render: (row) => `${row.quantity} ${row.unit || 'Nos'}`,
    },
    {
      key: 'unitPrice',
      title: 'Unit Price',
      render: (row) => formatCurrency(row.unitPrice),
    },
    {
      key: 'gstRate',
      title: 'GST',
      render: (row) => `${row.gstRate ?? 0}%`,
    },
    {
      key: 'lineTotal',
      title: 'Total',
      render: (row) => (
        <span style={{ fontWeight: 600 }}>
          {formatCurrency(row.lineTotal ?? row.taxableAmount ?? row.netAmount ?? 0)}
        </span>
      ),
    },
  ];

  return (
    <Card
      title={`${quotation.quotationNumber} (${quotation.revisionNumber || 'R0'})`}
      actions={<StatusBadge status={quotation.status} />}
      className="mb-md"
    >
      <div className="qtn-doc-meta">
        <div>
          <div className="qtn-doc-label">Customer</div>
          <div className="qtn-doc-val">{cust.companyName || '—'}</div>
          <div className="text-muted" style={{ fontSize: '0.78rem' }}>
            {cust.contactPersonName} {cust.mobile ? `• ${cust.mobile}` : ''}
          </div>
        </div>
        <div>
          <div className="qtn-doc-label">Quotation Date</div>
          <div className="qtn-doc-val">{formatDate(quotation.quotationDate)}</div>
        </div>
        <div>
          <div className="qtn-doc-label">Valid Until</div>
          <div className="qtn-doc-val">{formatDate(quotation.validityDate)}</div>
        </div>
        <div>
          <div className="qtn-doc-label">Tax Type</div>
          <div className="qtn-doc-val">{quotation.taxType || 'CGST_SGST'}</div>
        </div>
        <div>
          <div className="qtn-doc-label">Assigned To</div>
          <div className="qtn-doc-val">{quotation.assignedTo?.name || 'Unassigned'}</div>
        </div>
      </div>

      <DataTable
        columns={itemColumns}
        data={quotation.items || []}
        rowKey="_id"
        emptyTitle="No line items"
      />

      <div className="qtn-doc-totals">
        <div className="flex justify-between" style={{ fontSize: '0.86rem' }}>
          <span className="text-muted">Subtotal</span>
          <span>{formatCurrency(quotation.subtotal ?? quotation.itemsSubtotal)}</span>
        </div>
        {quotation.overallDiscountAmount > 0 && (
          <div className="flex justify-between" style={{ fontSize: '0.86rem' }}>
            <span className="text-muted">Overall Discount</span>
            <span>- {formatCurrency(quotation.overallDiscountAmount)}</span>
          </div>
        )}
        {(quotation.totalAdditionalCharges ?? quotation.chargesSubtotal) > 0 && (
          <div className="flex justify-between" style={{ fontSize: '0.86rem' }}>
            <span className="text-muted">Additional Charges</span>
            <span>{formatCurrency(quotation.totalAdditionalCharges ?? quotation.chargesSubtotal)}</span>
          </div>
        )}
        <div className="flex justify-between" style={{ fontSize: '0.86rem' }}>
          <span className="text-muted">Total GST</span>
          <span>{formatCurrency(quotation.totalGst ?? quotation.totalTax)}</span>
        </div>
        <div
          className="flex justify-between"
          style={{
            paddingTop: '0.5rem',
            borderTop: '1px solid var(--color-border)',
            fontSize: '1.08rem',
            fontWeight: 700,
          }}
        >
          <span>Grand Total</span>
          <span>{formatCurrency(quotation.grandTotal)}</span>
        </div>
        {quotation.amountInWords && (
          <div className="text-muted" style={{ fontSize: '0.78rem', textAlign: 'right' }}>
            {quotation.amountInWords}
          </div>
        )}
      </div>

      {(quotation.paymentTerms || quotation.deliveryTerms || quotation.termsAndConditions) && (
        <div
          style={{
            marginTop: '1.25rem',
            paddingTop: '1rem',
            borderTop: '1px solid rgba(15, 23, 42, 0.08)',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '1rem',
            fontSize: '0.84rem',
          }}
        >
          {quotation.paymentTerms && (
            <div>
              <div className="qtn-doc-label">Payment Terms</div>
              <p className="mt-sm">{quotation.paymentTerms}</p>
            </div>
          )}
          {quotation.deliveryTerms && (
            <div>
              <div className="qtn-doc-label">Delivery Terms</div>
              <p className="mt-sm">{quotation.deliveryTerms}</p>
            </div>
          )}
          {quotation.termsAndConditions && (
            <div style={{ gridColumn: '1 / -1' }}>
              <div className="qtn-doc-label">Terms &amp; Conditions</div>
              <p className="mt-sm" style={{ whiteSpace: 'pre-line' }}>
                {quotation.termsAndConditions}
              </p>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

export default QuotationDocumentPreview;
