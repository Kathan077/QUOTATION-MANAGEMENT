import { LogOut, Menu } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { ROUTES } from '../../config/routes';
import { useSettings } from '../../context/SettingsContext';
import { useAuth } from '../../hooks/useAuth';
import Button from '../common/Button';
import ReminderBell from './ReminderBell';
import './Navbar.css';

function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function Navbar({ onMenuClick }) {
  const { user, logout } = useAuth();
  const { settings } = useSettings();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate(ROUTES.LOGIN, { replace: true });
  };

  return (
    <header className="navbar no-print">
      <div className="navbar-left">
        <button
          type="button"
          className="navbar-menu-btn"
          onClick={onMenuClick}
          aria-label="Open navigation"
        >
          <Menu size={20} />
        </button>
        <span className="navbar-company">
          {settings?.companyName || 'MechTech Engineers'}
        </span>
        <span className="navbar-live-pill">
          <span className="navbar-live-dot" />
          Workspace Online
        </span>
      </div>

      <div className="navbar-right">
        <ReminderBell />

        <Link to={ROUTES.PROFILE} className="navbar-user-link">
          <span className="navbar-avatar">{getInitials(user?.name)}</span>
          <div className="navbar-user-meta">
            <span className="navbar-user-name">{user?.name}</span>
            <span className="navbar-user-role">{user?.role}</span>
          </div>
        </Link>

        <Button variant="ghost" size="sm" onClick={handleLogout} title="Sign out">
          <LogOut size={16} />
          <span>Logout</span>
        </Button>
      </div>
    </header>
  );
}

export default Navbar;
