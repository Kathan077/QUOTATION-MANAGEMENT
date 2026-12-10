import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { getApiErrorMessage } from '../../api/axiosInstance';
import { userApi } from '../../api/userApi';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import Loader from '../../components/common/Loader';
import PageHeader from '../../components/common/PageHeader';
import StatusBadge from '../../components/common/StatusBadge';
import PermissionMatrix from '../../components/users/PermissionMatrix';
import { ROUTES } from '../../config/routes';
import { useToast } from '../../context/ToastContext';
import './UserDetailsPage.css';

export function UserDetailsPage() {
  const { id } = useParams();
  const { showSuccess, showError } = useToast();

  const [user, setUser] = useState(null);
  const [permissions, setPermissions] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadUser = useCallback(async () => {
    setLoading(true);
    try {
      const data = await userApi.getUserById(id);
      setUser(data);
      setPermissions(data.permissions || {});
    } catch (err) {
      showError(getApiErrorMessage(err, 'Failed to load user details.'));
    } finally {
      setLoading(false);
    }
  }, [id, showError]);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  const handleSavePermissions = async () => {
    setSaving(true);
    try {
      const updated = await userApi.updateUserPermissions(id, permissions);
      setUser(updated);
      setPermissions(updated.permissions || permissions);
      showSuccess('User permissions updated successfully.');
    } catch (err) {
      showError(getApiErrorMessage(err, 'Failed to update permissions.'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <Loader text="Loading user permissions..." />;
  }

  if (!user) {
    return (
      <Card>
        <p className="text-danger">User not found.</p>
        <div className="mt-sm">
          <Link to={ROUTES.USERS}>
            <Button size="sm">Back to Users</Button>
          </Link>
        </div>
      </Card>
    );
  }

  return (
    <div>
      <PageHeader
        title={user.name}
        subtitle="Manage account details and granular module permissions"
        actions={
          <Link to={ROUTES.USERS}>
            <Button variant="secondary">
              <ArrowLeft size={16} />
              <span>Back to Users</span>
            </Button>
          </Link>
        }
      />

      <Card title="Account Summary" className="mb-md">
        <div className="user-detail-meta">
          <div>
            <div className="user-detail-label">Email</div>
            <div className="user-detail-value">{user.email}</div>
          </div>
          <div>
            <div className="user-detail-label">Phone</div>
            <div className="user-detail-value">{user.phone || '—'}</div>
          </div>
          <div>
            <div className="user-detail-label">Designation</div>
            <div className="user-detail-value">{user.designation || '—'}</div>
          </div>
          <div>
            <div className="user-detail-label">Role &amp; Status</div>
            <div className="user-detail-value flex items-center gap-sm">
              <span style={{ textTransform: 'capitalize' }}>{user.role}</span>
              <StatusBadge status={user.isActive ? 'Active' : 'Inactive'} />
            </div>
          </div>
        </div>
      </Card>

      <Card title="RBAC Permissions Matrix">
        <PermissionMatrix
          permissions={permissions}
          isAdmin={user.role === 'admin'}
          onChange={setPermissions}
          onSave={handleSavePermissions}
          saving={saving}
        />
      </Card>
    </div>
  );
}

export default UserDetailsPage;
