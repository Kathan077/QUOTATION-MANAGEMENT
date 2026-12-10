import './Tabs.css';

export function Tabs({ tabs = [], activeTab, onChange }) {
  return (
    <div className="tabs-bar" role="tablist">
      {tabs.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={activeTab === id}
          className={`tab-btn ${activeTab === id ? 'tab-btn-active' : ''}`}
          onClick={() => onChange(id)}
        >
          {Icon && <Icon size={16} />}
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}

export default Tabs;
