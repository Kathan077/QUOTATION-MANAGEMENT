import { Navigate } from 'react-router-dom';
import { ROUTES } from '../../config/routes';
import { usePermission } from '../../hooks/usePermission';

export function PermissionGuard({ module, action, children }) {
  const { can } = usePermission();

  if (module && action && !can(module, action)) {
    return <Navigate to={ROUTES.UNAUTHORIZED} replace />;
  }

  return children;
}

export default PermissionGuard;
