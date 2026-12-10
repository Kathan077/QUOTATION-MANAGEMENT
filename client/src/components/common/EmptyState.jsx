import { Inbox } from 'lucide-react';
import './EmptyState.css';

export function EmptyState({
  title = 'No records found',
  description,
  icon: Icon = Inbox,
  action,
}) {
  return (
    <div className="empty-state">
      <span className="empty-state-icon">
        <Icon size={20} />
      </span>
      <div className="empty-state-title">{title}</div>
      {description && <p className="empty-state-desc">{description}</p>}
      {action && <div className="mt-sm">{action}</div>}
    </div>
  );
}

export default EmptyState;
