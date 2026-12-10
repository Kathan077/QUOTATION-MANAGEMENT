import './StatCard.css';

export function StatCard({ label, value, meta, icon: Icon, tone = 'amber' }) {
  return (
    <div className="stat-card">
      <div>
        <div className="stat-card-label">{label}</div>
        <div className="stat-card-value">{value}</div>
        {meta && <div className="stat-card-meta">{meta}</div>}
      </div>
      {Icon && (
        <span className={`stat-card-icon stat-tone-${tone}`}>
          <Icon size={20} />
        </span>
      )}
    </div>
  );
}

export default StatCard;
