import { useState } from 'react';
import { Building2, Database, FileSliders } from 'lucide-react';
import { getApiErrorMessage } from '../../api/axiosInstance';
import { settingsApi } from '../../api/settingsApi';
import Loader from '../../components/common/Loader';
import PageHeader from '../../components/common/PageHeader';
import Tabs from '../../components/common/Tabs';
import BackupRestorePanel from '../../components/settings/BackupRestorePanel';
import CompanyProfileForm from '../../components/settings/CompanyProfileForm';
import QuotationDefaultsForm from '../../components/settings/QuotationDefaultsForm';
import { useSettings } from '../../context/SettingsContext';
import { useToast } from '../../context/ToastContext';
import './CompanySettingsPage.css';

const SETTINGS_TABS = [
  { id: 'profile', label: 'Company & Bank Profile', icon: Building2 },
  { id: 'quotation', label: 'Quotation & GST Defaults', icon: FileSliders },
  { id: 'backup', label: 'Data Backup & Restore', icon: Database },
];

export function CompanySettingsPage() {
  const { settings, loading, setSettings, refreshSettings } = useSettings();
  const { showSuccess, showError } = useToast();

  const [activeTab, setActiveTab] = useState('profile');
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const handleSave = async (payload) => {
    setSaving(true);
    try {
      const updated = await settingsApi.updateSettings(payload);
      setSettings(updated?.settings || updated);
      showSuccess('Company settings saved successfully.');
    } catch (err) {
      showError(getApiErrorMessage(err, 'Failed to save company settings.'));
    } finally {
      setSaving(false);
    }
  };

  const handleUploadLogo = async (file) => {
    setUploadingLogo(true);
    try {
      const updated = await settingsApi.uploadLogo(file);
      if (updated?.settings) {
        setSettings(updated.settings);
      } else {
        await refreshSettings();
      }
      showSuccess('Company logo uploaded successfully.');
    } catch (err) {
      showError(getApiErrorMessage(err, 'Failed to upload company logo.'));
    } finally {
      setUploadingLogo(false);
    }
  };

  if (loading && !settings) {
    return <Loader text="Loading company settings..." />;
  }

  return (
    <div className="company-settings-page">
      <PageHeader
        title="Company Settings"
        subtitle="Manage MechTech Engineers branding, bank details, GST defaults, and PDF quotation configuration"
      />

      <Tabs tabs={SETTINGS_TABS} activeTab={activeTab} onChange={setActiveTab} />

      {activeTab === 'profile' ? (
        <CompanyProfileForm
          settings={settings}
          onSave={handleSave}
          onUploadLogo={handleUploadLogo}
          saving={saving}
          uploadingLogo={uploadingLogo}
        />
      ) : activeTab === 'quotation' ? (
        <QuotationDefaultsForm
          settings={settings}
          onSave={handleSave}
          saving={saving}
        />
      ) : (
        <BackupRestorePanel />
      )}
    </div>
  );
}

export default CompanySettingsPage;
