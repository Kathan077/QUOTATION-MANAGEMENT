import Button from '../common/Button';
import './PermissionMatrix.css';

const PERMISSION_MODULES = [
  {
    key: 'customers',
    label: 'Customers',
    actions: [
      { key: 'view', label: 'View Customers' },
      { key: 'viewAll', label: 'View All Team Customers' },
      { key: 'create', label: 'Create Customers' },
      { key: 'edit', label: 'Edit Customers' },
    ],
  },
  {
    key: 'leads',
    label: 'Leads',
    actions: [
      { key: 'view', label: 'View Leads' },
      { key: 'viewAll', label: 'View All Team Leads' },
      { key: 'create', label: 'Create Leads' },
      { key: 'edit', label: 'Edit & Categorize Leads' },
      { key: 'assign', label: 'Assign Leads' },
      { key: 'convert', label: 'Convert Lead to Customer' },
    ],
  },
  {
    key: 'products',
    label: 'Products',
    actions: [
      { key: 'view', label: 'View Products' },
      { key: 'create', label: 'Add Products' },
      { key: 'edit', label: 'Edit Products & Images' },
    ],
  },
  {
    key: 'quotations',
    label: 'Quotations',
    actions: [
      { key: 'view', label: 'View Quotations' },
      { key: 'viewAll', label: 'View All Team Quotations' },
      { key: 'create', label: 'Create Quotations' },
      { key: 'edit', label: 'Edit Draft Quotations' },
      { key: 'revise', label: 'Create Revisions (R1/R2)' },
      { key: 'changeStatus', label: 'Change Quotation Status' },
      { key: 'downloadPdf', label: 'Download / Print PDF' },
    ],
  },
  {
    key: 'followUps',
    label: 'Follow-ups',
    actions: [
      { key: 'view', label: 'View Follow-ups' },
      { key: 'viewAll', label: 'View Team Follow-ups' },
      { key: 'create', label: 'Schedule Follow-ups' },
      { key: 'recordOutcome', label: 'Record Activity Outcome' },
      { key: 'reschedule', label: 'Reschedule Follow-ups' },
    ],
  },
  {
    key: 'reports',
    label: 'Reports',
    actions: [
      { key: 'view', label: 'View Reports' },
      { key: 'viewAll', label: 'View Company-Wide Reports' },
    ],
  },
  {
    key: 'users',
    label: 'Users & Access',
    actions: [{ key: 'manage', label: 'Manage Users & Permissions' }],
  },
  {
    key: 'settings',
    label: 'Company Settings',
    actions: [{ key: 'manage', label: 'Manage Company Settings' }],
  },
  {
    key: 'activityLogs',
    label: 'Activity Logs',
    actions: [{ key: 'view', label: 'View Audit Logs' }],
  },
];

export function PermissionMatrix({
  permissions = {},
  isAdmin = false,
  onChange,
  onSave,
  saving = false,
}) {
  const handleToggle = (modKey, actKey, checked) => {
    onChange({
      ...permissions,
      [modKey]: {
        ...(permissions[modKey] || {}),
        [actKey]: checked,
      },
    });
  };

  const handleToggleModule = (mod) => {
    const currentMod = permissions[mod.key] || {};
    const allChecked = mod.actions.every((act) => Boolean(currentMod[act.key]));
    const nextMod = mod.actions.reduce((acc, act) => {
      acc[act.key] = !allChecked;
      return acc;
    }, {});
    onChange({ ...permissions, [mod.key]: nextMod });
  };

  return (
    <div>
      {isAdmin && (
        <div className="perm-admin-notice">
          This account has the <strong>Administrator</strong> role and automatically receives full
          access to every module.
        </div>
      )}

      <div className="perm-matrix-grid">
        {PERMISSION_MODULES.map((mod) => {
          const modPerms = permissions[mod.key] || {};
          const allChecked = mod.actions.every((act) => Boolean(modPerms[act.key]));

          return (
            <div key={mod.key} className="perm-module-card">
              <div className="perm-module-head">
                <span className="perm-module-title">{mod.label}</span>
                {!isAdmin && (
                  <button
                    type="button"
                    className="perm-toggle-all"
                    onClick={() => handleToggleModule(mod)}
                  >
                    {allChecked ? 'Clear' : 'Select All'}
                  </button>
                )}
              </div>

              <div className="perm-actions-list">
                {mod.actions.map((act) => (
                  <label key={act.key} className="perm-checkbox-item">
                    <input
                      type="checkbox"
                      disabled={isAdmin}
                      checked={isAdmin ? true : Boolean(modPerms[act.key])}
                      onChange={(e) => handleToggle(mod.key, act.key, e.target.checked)}
                    />
                    <span>{act.label}</span>
                  </label>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {!isAdmin && onSave && (
        <div style={{ marginTop: '1.25rem', display: 'flex', justifyContent: 'flex-end' }}>
          <Button onClick={onSave} loading={saving}>
            Save Permissions
          </Button>
        </div>
      )}
    </div>
  );
}

export default PermissionMatrix;
