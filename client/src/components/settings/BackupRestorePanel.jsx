import { useRef, useState } from 'react';
import { AlertTriangle, Download, FileSpreadsheet, Upload } from 'lucide-react';
import { getApiErrorMessage } from '../../api/axiosInstance';
import { settingsApi } from '../../api/settingsApi';
import { useSettings } from '../../context/SettingsContext';
import { useToast } from '../../context/ToastContext';
import Button from '../common/Button';
import Card from '../common/Card';
import Modal from '../common/Modal';

export function BackupRestorePanel() {
  const { showSuccess, showError } = useToast();
  const { refreshSettings } = useSettings();
  const fileInputRef = useRef(null);

  const [exporting, setExporting] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [lastRestoreResult, setLastRestoreResult] = useState(null);

  const handleDownloadBackup = async () => {
    setExporting(true);
    try {
      const response = await settingsApi.exportBackup();
      const disposition = response.headers?.['content-disposition'] || '';
      const match = disposition.match(/filename="?([^"]+)"?/i);
      const filename =
        match?.[1] ||
        `mechtech-backup-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.xlsx`;

      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);

      showSuccess(`Excel backup downloaded (${filename}).`);
    } catch (err) {
      showError(getApiErrorMessage(err, 'Failed to download Excel backup.'));
    } finally {
      setExporting(false);
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    setConfirmOpen(true);
  };

  const handleConfirmRestore = async () => {
    if (!selectedFile) return;
    setRestoring(true);
    try {
      const res = await settingsApi.restoreBackup(selectedFile);
      setLastRestoreResult(res);
      await refreshSettings();
      showSuccess(
        `Restored ${res?.totalRecords ?? 0} records across ${res?.restoredCollections ?? 0} collections.`
      );
    } catch (err) {
      showError(getApiErrorMessage(err, 'Failed to restore Excel backup.'));
    } finally {
      setRestoring(false);
      setConfirmOpen(false);
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleCancelRestore = () => {
    setConfirmOpen(false);
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1rem' }}>
      <Card title="Download Excel Backup (.xlsx)">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <p className="text-muted" style={{ fontSize: '0.86rem', lineHeight: 1.5 }}>
            Export all software data (Customers, Leads, Products, Quotations, Follow-ups, Users,
            Company Settings, and Activity Logs) into a single multi-sheet{' '}
            <strong>Microsoft Excel (.xlsx)</strong> file saved directly to your computer.
          </p>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.6rem',
              padding: '0.65rem 0.85rem',
              borderRadius: '10px',
              background: 'rgba(248, 250, 252, 0.85)',
              border: '1px solid var(--color-border)',
              fontSize: '0.82rem',
            }}
          >
            <FileSpreadsheet size={18} style={{ color: '#16a34a', flexShrink: 0 }} />
            <span>Each database collection is saved as its own readable Excel worksheet tab.</span>
          </div>
          <div>
            <Button onClick={handleDownloadBackup} loading={exporting}>
              <Download size={16} />
              <span>Download Full Backup (.xlsx)</span>
            </Button>
          </div>
        </div>
      </Card>

      <Card title="Restore from Excel Backup">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          <p className="text-muted" style={{ fontSize: '0.86rem', lineHeight: 1.5 }}>
            Upload a previously downloaded MechTech <strong>.xlsx</strong> backup workbook to
            restore all records if data was accidentally deleted or lost.
          </p>
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.6rem',
              padding: '0.65rem 0.85rem',
              borderRadius: '10px',
              background: 'rgba(254, 243, 199, 0.45)',
              border: '1px solid rgba(245, 158, 11, 0.35)',
              fontSize: '0.8rem',
              color: '#92400e',
            }}
          >
            <AlertTriangle size={17} style={{ flexShrink: 0, marginTop: '1px' }} />
            <span>
              Restoring replaces current database records with the data from the selected Excel
              backup file. Always download a fresh backup first.
            </span>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls"
            style={{ display: 'none' }}
            onChange={handleFileChange}
          />
          <div>
            <Button
              variant="secondary"
              loading={restoring}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={16} />
              <span>Upload &amp; Restore (.xlsx)</span>
            </Button>
          </div>

          {lastRestoreResult && (
            <div style={{ fontSize: '0.8rem', color: '#15803d', fontWeight: 600 }}>
              Last restore: {lastRestoreResult.totalRecords} records restored across{' '}
              {lastRestoreResult.restoredCollections} collections.
            </div>
          )}
        </div>
      </Card>

      <Modal
        isOpen={confirmOpen}
        onClose={handleCancelRestore}
        size="sm"
        title="Restore Database from Excel Backup"
        footer={
          <div className="flex items-center justify-end gap-sm">
            <Button variant="secondary" onClick={handleCancelRestore} disabled={restoring}>
              Cancel
            </Button>
            <Button onClick={handleConfirmRestore} loading={restoring}>
              Yes, Restore Backup
            </Button>
          </div>
        }
      >
        <p style={{ fontSize: '0.88rem', lineHeight: 1.5 }}>
          Are you sure you want to restore all data from{' '}
          <strong>&quot;{selectedFile?.name || ''}&quot;</strong>? This will replace existing
          database records with the backup contents.
        </p>
      </Modal>
    </div>
  );
}

export default BackupRestorePanel;
