import { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { getApiErrorMessage } from '../../api/axiosInstance';
import Button from '../../components/common/Button';
import AuthLayout from '../../components/layout/AuthLayout';
import { ROUTES } from '../../config/routes';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../hooks/useAuth';
import './LoginPage.css';

export function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const { showSuccess, showInfo } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to={ROUTES.DASHBOARD} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !password) {
      setError('Email and password are required.');
      return;
    }

    setSubmitting(true);
    try {
      const loggedUser = await login({ email: email.trim(), password });
      showSuccess(`Welcome back, ${loggedUser?.name || 'User'}`);
      const target = location.state?.from?.pathname || ROUTES.DASHBOARD;
      navigate(target, { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Invalid email or password.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = () => {
    showInfo('Please contact your MechTech Administrator to reset your password.');
  };

  const handleQuickAdminLogin = async () => {
    const adminEmail = 'admin@mechtech.local';
    const adminPassword = 'Admin@12345';
    setEmail(adminEmail);
    setPassword(adminPassword);
    setError('');
    setSubmitting(true);
    try {
      const loggedUser = await login({ email: adminEmail, password: adminPassword });
      showSuccess(`Welcome back, ${loggedUser?.name || 'Admin'}`);
      const target = location.state?.from?.pathname || ROUTES.DASHBOARD;
      navigate(target, { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Quick Admin Login failed. Ensure server is seeded.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      <div className="login-header">
        <div className="login-kicker-row">
          <span className="login-kicker">Authorized Access</span>
          <span className="login-kicker-line" />
        </div>
        <h1>Sign in to MechTech</h1>
        <p>Use your staff email and password to open the workspace.</p>
      </div>

      {error && (
        <div className="login-alert" role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <div className="login-field">
          <label htmlFor="email" className="login-label">
            Email Address
          </label>
          <div className="login-input-wrap">
            <span className="login-input-icon">
              <Mail size={17} />
            </span>
            <input
              id="email"
              name="email"
              type="email"
              className="login-input"
              placeholder="Enter your email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
          </div>
        </div>

        <div className="login-field">
          <label htmlFor="password" className="login-label">
            Password
          </label>
          <div className="login-input-wrap">
            <span className="login-input-icon">
              <Lock size={17} />
            </span>
            <input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              className="login-input"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
            />
            <button
              type="button"
              className="login-password-toggle"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
        </div>

        <div className="login-meta-row">
          <label className="login-remember">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
            />
            <span>Remember me</span>
          </label>
          <button
            type="button"
            className="login-forgot-btn"
            onClick={handleForgotPassword}
          >
            Forgot Password?
          </button>
        </div>

        <Button
          type="submit"
          fullWidth
          loading={submitting}
          className="login-submit-btn"
        >
          <span>Sign In to Workspace</span>
          <ArrowRight size={17} />
        </Button>

        {import.meta.env.DEV && (
          <button
            type="button"
            className="login-quick-admin-btn"
            onClick={handleQuickAdminLogin}
            disabled={submitting}
          >
            <Zap size={15} />
            <span>Quick Admin Login (Dev)</span>
          </button>
        )}
      </form>

      <div className="login-footer-note">
        <ShieldCheck size={18} />
        <span>
          Protected by role-based permissions. Contact your administrator if you need
          access.
        </span>
      </div>
    </AuthLayout>
  );
}

export default LoginPage;
