import { STATUS_TONE } from '../../config/constants';
import './StatusBadge.css';

export function StatusBadge({ status, tone }) {
  const resolvedTone = tone || STATUS_TONE[status] || 'neutral';
  return <span className={`status-badge status-badge-${resolvedTone}`}>{status}</span>;
}

export default StatusBadge;
