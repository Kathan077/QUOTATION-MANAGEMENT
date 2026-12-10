import { AlertTriangle } from 'lucide-react';
import Button from '../common/Button';
import './OverdueAlertBanner.css';

export function OverdueAlertBanner({ count = 0, onViewOverdue }) {
  if (!count) return null;

  return (
    <div className="overdue-banner" role="alert">
      <div className="overdue-banner-left">
        <span className="overdue-banner-icon">
          <AlertTriangle size={18} />
        </span>
        <div>
          <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>
            {count} Overdue Follow-up{count > 1 ? 's' : ''} Require Attention
          </div>
          <div style={{ fontSize: '0.8rem' }}>
            Scheduled dates have passed without completion. Record outcomes or reschedule them.
          </div>
        </div>
      </div>

      {onViewOverdue && (
        <Button variant="danger" size="sm" onClick={onViewOverdue}>
          View Overdue
        </Button>
      )}
    </div>
  );
}

export default OverdueAlertBanner;
