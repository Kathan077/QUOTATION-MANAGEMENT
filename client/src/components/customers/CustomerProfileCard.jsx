import Card from '../common/Card';
import StatusBadge from '../common/StatusBadge';
import './CustomerProfileCard.css';

export function CustomerProfileCard({ customer }) {
  if (!customer) return null;

  const addr = customer.address || {};
  const addressText = [addr.line1, addr.line2, addr.city, addr.state, addr.pincode]
    .filter(Boolean)
    .join(', ');

  return (
    <Card
      title={`${customer.companyName} (${customer.customerCode || 'CUST'})`}
      actions={<StatusBadge status={customer.isActive ? 'Active' : 'Inactive'} />}
      className="mb-md"
    >
      <div className="cust-profile-grid">
        <div>
          <div className="cust-profile-label">Contact Person</div>
          <div className="cust-profile-value">{customer.contactPersonName}</div>
        </div>
        <div>
          <div className="cust-profile-label">Mobile / Alternate</div>
          <div className="cust-profile-value">
            {customer.mobile}
            {customer.alternateMobile ? ` / ${customer.alternateMobile}` : ''}
          </div>
        </div>
        <div>
          <div className="cust-profile-label">Email</div>
          <div className="cust-profile-value">{customer.email || '—'}</div>
        </div>
        <div>
          <div className="cust-profile-label">GSTIN / PAN</div>
          <div className="cust-profile-value">
            {customer.businessDetails?.gstin || '—'}
            {customer.businessDetails?.pan ? ` / ${customer.businessDetails.pan}` : ''}
          </div>
        </div>
        <div>
          <div className="cust-profile-label">Industry</div>
          <div className="cust-profile-value">{customer.businessDetails?.industry || '—'}</div>
        </div>
        <div>
          <div className="cust-profile-label">Assigned To</div>
          <div className="cust-profile-value">{customer.assignedTo?.name || 'Unassigned'}</div>
        </div>
        <div style={{ gridColumn: '1 / -1' }}>
          <div className="cust-profile-label">Address</div>
          <div className="cust-profile-value">{addressText || '—'}</div>
        </div>
        {customer.additionalInfo && (
          <div style={{ gridColumn: '1 / -1' }}>
            <div className="cust-profile-label">Additional Info</div>
            <div className="cust-profile-value" style={{ fontWeight: 400 }}>
              {customer.additionalInfo}
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}

export default CustomerProfileCard;
