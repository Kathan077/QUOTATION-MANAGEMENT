import { useEffect, useState } from 'react';
import { getApiErrorMessage } from '../../api/axiosInstance';
import Button from '../common/Button';
import Input from '../common/Input';
import Modal from '../common/Modal';
import Select from '../common/Select';
import './UserFormModal.css';

const EMPTY_FORM = {
  name: '',
  email: '',
  phone: '',
  designation: '',
  role: 'employee',
  password: '',
  resetPassword: '',
};

export function UserFormModal({ isOpen, onClose, user, onSubmit, saving }) {
  const isEdit = Boolean(user?._id);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setError('');
      setForm(
        user?._id
          ? {
              name: user.name || '',
              email: user.email || '',
              phone: user.phone || '',
              designation: user.designation || '',
              role: user.role || 'employee',
              password: '',
              resetPassword: '',
            }
          : EMPTY_FORM
      );
    }
  }, [isOpen, user]);

  const handleField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.name.trim().length < 2) {
      setError('Name must be at least 2 characters.');
      return;
    }
    if (!form.email.trim()) {
      setError('Email is required.');
      return;
    }
    if (!isEdit && form.password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (isEdit && form.resetPassword && form.resetPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }

    const payload = {
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      designation: form.designation.trim(),
      role: form.role,
    };

    if (!isEdit) {
      payload.password = form.password;
    } else if (form.resetPassword) {
      payload.resetPassword = form.resetPassword;
    }

    try {
      await onSubmit(payload);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to save user account.'));
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? `Edit User: ${user.name}` : 'Create Employee / Admin Account'}
    >
      {error && (
        <div
          style={{
            padding: '0.6rem 0.85rem',
            marginBottom: '1rem',
            borderRadius: '8px',
            backgroundColor: 'var(--color-danger-bg)',
            color: 'var(--color-danger)',
            fontSize: '0.84rem',
          }}
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="user-form-grid">
          <Input
            label="Full Name"
            name="name"
            value={form.name}
            onChange={(e) => handleField('name', e.target.value)}
            required
          />
          <Input
            label="Email Address"
            name="email"
            type="email"
            value={form.email}
            onChange={(e) => handleField('email', e.target.value)}
            required
          />
          <Input
            label="Phone"
            name="phone"
            value={form.phone}
            onChange={(e) => handleField('phone', e.target.value)}
          />
          <Input
            label="Designation"
            name="designation"
            placeholder="e.g., Sales Engineer"
            value={form.designation}
            onChange={(e) => handleField('designation', e.target.value)}
          />
          <Select
            label="Role"
            name="role"
            value={form.role}
            onChange={(e) => handleField('role', e.target.value)}
            options={[
              { value: 'employee', label: 'Employee' },
              { value: 'admin', label: 'Administrator' },
            ]}
          />
          {!isEdit ? (
            <Input
              label="Initial Password"
              name="password"
              type="password"
              placeholder="Min 8 characters"
              value={form.password}
              onChange={(e) => handleField('password', e.target.value)}
              required
            />
          ) : (
            <Input
              label="Reset Password (Optional)"
              name="resetPassword"
              type="password"
              placeholder="Leave blank to keep current"
              value={form.resetPassword}
              onChange={(e) => handleField('resetPassword', e.target.value)}
            />
          )}
        </div>

        <div className="user-form-actions">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {isEdit ? 'Save Changes' : 'Create User'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default UserFormModal;
