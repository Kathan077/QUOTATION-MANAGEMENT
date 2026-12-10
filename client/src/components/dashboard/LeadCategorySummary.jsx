import { LEAD_CATEGORIES } from '../../config/constants';
import Card from '../common/Card';
import StatusBadge from '../common/StatusBadge';
import './LeadCategorySummary.css';

function normalizeCounts(summary) {
  if (!summary) return {};
  if (Array.isArray(summary)) {
    return summary.reduce((acc, item) => {
      const key = item.category || item._id;
      if (key) acc[key] = item.count || 0;
      return acc;
    }, {});
  }
  return summary;
}

export function LeadCategorySummary({ summary }) {
  const counts = normalizeCounts(summary);
  const total = Object.values(counts).reduce((sum, n) => sum + (Number(n) || 0), 0);

  return (
    <Card title="Lead Pipeline by Category">
      <div className="lead-summary-list">
        {LEAD_CATEGORIES.map((category) => {
          const count = Number(counts[category]) || 0;
          const pct = total > 0 ? Math.round((count / total) * 100) : 0;
          return (
            <div key={category} className="lead-summary-row">
              <div className="lead-summary-head">
                <StatusBadge status={category} />
                <span className="lead-summary-count">{count}</span>
              </div>
              <div className="lead-summary-track">
                <div className="lead-summary-fill" style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

export default LeadCategorySummary;
