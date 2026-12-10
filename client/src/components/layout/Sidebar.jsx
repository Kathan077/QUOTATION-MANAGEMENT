import { Link, NavLink } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Building2,
  CalendarCheck2,
  FileText,
  LayoutDashboard,
  Package,
  Settings,
  Target,
  Users,
  X,
} from 'lucide-react';
import { PERMISSIONS } from '../../config/permissions';
import { ROUTES } from '../../config/routes';
import { usePermission } from '../../hooks/usePermission';
import './Sidebar.css';

export function Sidebar({ isOpen, onClose }) {
  const { can } = usePermission();

  const mainLinks = [
    { to: ROUTES.DASHBOARD, label: 'Dashboard', icon: LayoutDashboard, show: true },
    {
      to: ROUTES.QUOTATIONS,
      label: 'Quotations',
      icon: FileText,
      show: can(...PERMISSIONS.QUOTATIONS.VIEW),
    },
    {
      to: ROUTES.FOLLOW_UPS,
      label: 'Follow-ups',
      icon: CalendarCheck2,
      show: can(...PERMISSIONS.FOLLOW_UPS.VIEW),
    },
    {
      to: ROUTES.CUSTOMERS,
      label: 'Customers',
      icon: Building2,
      show: can(...PERMISSIONS.CUSTOMERS.VIEW),
    },
    {
      to: ROUTES.LEADS,
      label: 'Leads',
      icon: Target,
      show: can(...PERMISSIONS.LEADS.VIEW),
    },
    {
      to: ROUTES.PRODUCTS,
      label: 'Products',
      icon: Package,
      show: can(...PERMISSIONS.PRODUCTS.VIEW),
    },
    {
      to: ROUTES.REPORTS,
      label: 'Reports',
      icon: BarChart3,
      show: can(...PERMISSIONS.REPORTS.VIEW),
    },
  ].filter((item) => item.show);

  const adminLinks = [
    {
      to: ROUTES.USERS,
      label: 'Users & Access',
      icon: Users,
      show: can(...PERMISSIONS.USERS.MANAGE),
    },
    {
      to: ROUTES.SETTINGS,
      label: 'Company Settings',
      icon: Settings,
      show: can(...PERMISSIONS.SETTINGS.MANAGE),
    },
    {
      to: ROUTES.ACTIVITY_LOGS,
      label: 'Activity Logs',
      icon: Activity,
      show: can(...PERMISSIONS.ACTIVITY_LOGS.VIEW),
    },
  ].filter((item) => item.show);

  const renderLink = ({ to, label, icon: Icon }) => (
    <NavLink
      key={to}
      to={to}
      end={to === ROUTES.DASHBOARD}
      onClick={onClose}
      className={({ isActive }) =>
        `sidebar-link ${isActive ? 'sidebar-link-active' : ''}`
      }
    >
      <Icon size={17} />
      <span>{label}</span>
    </NavLink>
  );

  return (
    <aside className={`sidebar ${isOpen ? 'sidebar-open' : ''}`}>
      <div className="sidebar-brand">
        <Link to={ROUTES.DASHBOARD} className="sidebar-logo-link" onClick={onClose}>
          <svg
            width="34"
            height="34"
            viewBox="0 0 100 100"
            xmlns="http://www.w3.org/2000/svg"
            style={{ flexShrink: 0, display: 'block' }}
          >
            <g fill="#1f242b" stroke="#1f242b" strokeWidth="2" strokeLinejoin="round">
              <polygon points="43,5 57,5 60,18 40,18" />
              <polygon points="43,5 57,5 60,18 40,18" transform="rotate(45 50 50)" />
              <polygon points="43,5 57,5 60,18 40,18" transform="rotate(90 50 50)" />
              <polygon points="43,5 57,5 60,18 40,18" transform="rotate(135 50 50)" />
              <polygon points="43,5 57,5 60,18 40,18" transform="rotate(180 50 50)" />
              <polygon points="43,5 57,5 60,18 40,18" transform="rotate(225 50 50)" />
              <polygon points="43,5 57,5 60,18 40,18" transform="rotate(270 50 50)" />
              <polygon points="43,5 57,5 60,18 40,18" transform="rotate(315 50 50)" />
              <circle cx="50" cy="50" r="35" stroke="none" />
            </g>
            <circle cx="50" cy="50" r="28" fill="#1f242b" stroke="#ffffff" strokeWidth="2.5" />
            <path
              d="M28,31 L72,31 L74,33.5 L74,37.5 L56,37.5 L56,45.5 L50,51 L44,45.5 L44,37.5 L26,37.5 L26,33.5 Z"
              fill="#ffa800"
            />
            <path
              d="M26,39.5 L35.5,39.5 L50,53 L64.5,39.5 L74,39.5 L74,69 L71,71 L64.5,71 L64.5,49.5 L50,62.5 L35.5,49.5 L35.5,71 L29,71 L26,69 Z"
              fill="#ffa800"
            />
            <path d="M44,61 L50,66.5 L56,61 L56,71 L44,71 Z" fill="#ffa800" />
          </svg>
          <span className="sidebar-brand-text">
            <span className="sidebar-brand-accent">M</span>echTech{' '}
            <span className="sidebar-brand-accent">E</span>ngineers
          </span>
        </Link>
        <button
          type="button"
          className="sidebar-close-btn"
          onClick={onClose}
          aria-label="Close navigation"
        >
          <X size={20} />
        </button>
      </div>

      <nav className="sidebar-nav">
        <div className="sidebar-section-label">Workspace</div>
        {mainLinks.map(renderLink)}

        {adminLinks.length > 0 && (
          <>
            <div className="sidebar-section-label">Administration</div>
            {adminLinks.map(renderLink)}
          </>
        )}
      </nav>
    </aside>
  );
}

export default Sidebar;
