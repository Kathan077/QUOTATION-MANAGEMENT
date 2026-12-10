import { Link } from 'react-router-dom';
import Button from '../../components/common/Button';
import { ROUTES } from '../../config/routes';
import './UnauthorizedPage.css';

export function NotFoundPage() {
  return (
    <div className="error-page">
      <div className="error-page-code">404</div>
      <h1>Page Not Found</h1>
      <p className="text-muted">The page you are looking for does not exist.</p>
      <Link to={ROUTES.DASHBOARD}>
        <Button>Go to Dashboard</Button>
      </Link>
    </div>
  );
}

export default NotFoundPage;
