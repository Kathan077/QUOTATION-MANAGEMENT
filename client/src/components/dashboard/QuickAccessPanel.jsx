import { Building2, CalendarCheck2, FilePlus2, Package, Target, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PERMISSIONS } from '../../config/permissions';
import { ROUTES } from '../../config/routes';
import { usePermission } from '../../hooks/usePermission';
import Card from '../common/Card';
import './QuickAccessPanel.css';

export function QuickAccessPanel() {
  const { can } = usePermission();

  const shortcuts = [
    {
      to: ROUTES.QUOTATIONS,
      label: 'Quotations',
      icon: FilePlus2,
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
      to: ROUTES.USERS,
      label: 'Team Access',
      icon: Users,
      show: can(...PERMISSIONS.USERS.MANAGE),
    },
  ].filter((item) => item.show);

  return (
    <Card title="Quick Access">
      <div className="quick-access-grid">
        {shortcuts.map(({ to, label, icon: Icon }) => (
          <Link key={to} to={to} className="quick-access-item">
            <Icon size={17} />
            <span>{label}</span>
          </Link>
        ))}
      </div>
    </Card>
  );
}

export default QuickAccessPanel;
