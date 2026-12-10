import { useState } from 'react';
import { authApi } from '../../api/authApi';
import { getApiErrorMessage } from '../../api/axiosInstance';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import Input from '../../components/common/Input';
import PageHeader from '../../components/common/PageHeader';
import StatusBadge from '../../components/common/StatusBadge';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../hooks/useAuth';
import './ProfilePage.css';

export function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const { showSuccess, showError } = useToast();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (!currentPassword || !newPassword) {
      showError('Please fill in both current and new password.');
      return;
    }
    if (newPassword !== confirmPassword) {
      showError('New password and confirmation do not match.');
      return;
    }

    setSaving(true);
    try {
      await authApi.changePassword({ currentPassword, newPassword });
      showSuccess('Password updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      await refreshUser();
    } catch (err) {
      showError(getApiErrorMessage(err, 'Unable to update password.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader title="My Profile" subtitle="View your account details and update your password" />

      <div className="profile-grid">
        <Card title="Account Details">
          <div className="profile-details">
            <div className="profile-row">
              <span className="profile-row-label">Name</span>
              <span className="profile-row-value">{user?.name}</span>
            </div>
            <div className="profile-row">
              <span className="profile-row-label">Email</span>
              <span className="profile-row-value">{user?.email}</span>
            </div>
            <div className="profile-row">
              <span className="profile-row-label">Phone</span>
              <span className="profile-row-value">{user?.phone || '—'}</span>
            </div>
            <div className="profile-row">
              <span className="profile-row-label">Role</span>
              <span className="profile-row-value" style={{ textTransform: 'capitalize' }}>
                {user?.role}
              </span>
            </div>
            <div className="profile-row">
              <span className="profile-row-label">Status</span>
              <StatusBadge status={user?.isActive === false ? 'Inactive' : 'Active'} />
            </div>
          </div>
        </Card>

        <Card title="Change Password">
          <form onSubmit={handlePasswordChange}>
            <Input
              label="Current Password"
              name="currentPassword"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
            <Input
              label="New Password"
              name="newPassword"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
            <Input
              label="Confirm New Password"
              name="confirmPassword"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
            <Button type="submit" loading={saving}>
              Update Password
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}

export default ProfilePage;
