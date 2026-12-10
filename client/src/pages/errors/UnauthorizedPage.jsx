import { Link } from 'react-router-dom';
import Button from '../../components/common/Button';
import { ROUTES } from '../../config/routes';
import './UnauthorizedPage.css';

export function UnauthorizedPage() {
  return (
    <div className="error-page">
      <div className="error-page-code">403</div>
      <h1>Access Denied</h1>
      <p className="text-muted">You do not have permission to view this page.</p>
      <Link to={ROUTES.DASHBOARD}>
        <Button>Back to Dashboard</Button>
      </Link>
    </div>
  );
}

export default UnauthorizedPage;
