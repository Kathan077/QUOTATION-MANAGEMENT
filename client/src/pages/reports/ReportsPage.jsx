import { useCallback, useEffect, useState } from 'react';
import { CalendarCheck2, FileText, Target, Users } from 'lucide-react';
import { getApiErrorMessage } from '../../api/axiosInstance';
import { reportApi } from '../../api/reportApi';
import { userApi } from '../../api/userApi';
import Loader from '../../components/common/Loader';
import PageHeader from '../../components/common/PageHeader';
import Tabs from '../../components/common/Tabs';
import EmployeeReportTab from '../../components/reports/EmployeeReportTab';
import FollowUpReportTab from '../../components/reports/FollowUpReportTab';
import LeadReportTab from '../../components/reports/LeadReportTab';
import QuotationReportTab from '../../components/reports/QuotationReportTab';
import ReportFilterBar from '../../components/reports/ReportFilterBar';
import { PERMISSIONS } from '../../config/permissions';
import { useToast } from '../../context/ToastContext';
import { usePermission } from '../../hooks/usePermission';
import { exportCsv } from '../../utils/exportCsv';
import './ReportsPage.css';

const REPORT_TABS = [
  { id: 'quotations', label: 'Quotation Reports', icon: FileText },
  { id: 'follow-ups', label: 'Follow-up Reports', icon: CalendarCheck2 },
  { id: 'leads', label: 'Lead Reports', icon: Target },
  { id: 'employees', label: 'Employee Activity', icon: Users },
];

const INITIAL_FILTERS = {
  fromDate: '',
  toDate: '',
  assignedTo: '',
  status: '',
};

export function ReportsPage() {
  const { can } = usePermission();
  const { showError } = useToast();
  const canViewAll = can(...PERMISSIONS.REPORTS.VIEW_ALL);

  const [activeTab, setActiveTab] = useState('quotations');
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [employees, setEmployees] = useState([]);
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (canViewAll) {
      userApi
        .getAssignableEmployees()
        .then((list) => setEmployees(Array.isArray(list) ? list : []))
        .catch(() => {});
    }
  }, [canViewAll]);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (filters.fromDate) params.fromDate = filters.fromDate;
      if (filters.toDate) params.toDate = filters.toDate;
      if (filters.assignedTo) params.assignedTo = filters.assignedTo;
      if (activeTab === 'quotations' && filters.status) params.status = filters.status;

      let data = null;
      if (activeTab === 'quotations') data = await reportApi.getQuotationReport(params);
      else if (activeTab === 'follow-ups') data = await reportApi.getFollowUpReport(params);
      else if (activeTab === 'leads') data = await reportApi.getLeadReport(params);
      else data = await reportApi.getEmployeeReport(params);

      setReportData(data);
    } catch (err) {
      showError(getApiErrorMessage(err, 'Failed to generate report.'));
    } finally {
      setLoading(false);
    }
  }, [activeTab, filters, showError]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleExport = () => {
    if (!reportData) return;
    if (activeTab === 'quotations') {
      const rows = Object.entries(reportData.statusBreakdown || {}).map(([status, info]) => ({
        status,
        count: info?.count ?? 0,
        totalValue: info?.totalValue ?? 0,
      }));
      exportCsv(
        'quotation-report.csv',
        [
          { label: 'Status', key: 'status' },
          { label: 'Count', key: 'count' },
          { label: 'Total Value', key: 'totalValue' },
        ],
        rows
      );
    } else if (activeTab === 'follow-ups') {
      exportCsv(
        'follow-up-report.csv',
        [
          { label: 'Employee', get: (r) => r.name || r.employeeName || '' },
          { label: 'Total', get: (r) => r.total ?? r.totalFollowUps ?? 0 },
          { label: 'Pending', get: (r) => r.pending ?? r.pendingCount ?? 0 },
          { label: 'Overdue', get: (r) => r.overdue ?? r.overdueCount ?? 0 },
          { label: 'Completed', get: (r) => r.completed ?? r.completedCount ?? 0 },
        ],
        reportData.employeeWise || []
      );
    } else if (activeTab === 'leads') {
      const rows = Object.entries(reportData.breakdown || {}).map(([category, info]) => ({
        category,
        count: info?.count ?? 0,
        estimatedValue: info?.estimatedValue ?? info?.totalValue ?? 0,
      }));
      exportCsv(
        'lead-report.csv',
        [
          { label: 'Category', key: 'category' },
          { label: 'Count', key: 'count' },
          { label: 'Estimated Value', key: 'estimatedValue' },
        ],
        rows
      );
    } else {
      exportCsv(
        'employee-activity-report.csv',
        [
          { label: 'Employee', key: 'name' },
          { label: 'Email', key: 'email' },
          { label: 'Quotations Created', key: 'quotationsCreated' },
          { label: 'Quoted Value', key: 'totalQuotedValue' },
          { label: 'Won Quotations', key: 'wonQuotations' },
          { label: 'Won Value', key: 'wonValue' },
          { label: 'Follow-ups', key: 'totalFollowUps' },
          { label: 'Pending Follow-ups', key: 'pendingFollowUps' },
        ],
        reportData.employees || []
      );
    }
  };

  return (
    <div>
      <PageHeader
        title="Reports & Business Analytics"
        subtitle="Analyze quotation performance, follow-up execution, lead conversions, and team activity"
      />

      <Tabs tabs={REPORT_TABS} activeTab={activeTab} onChange={setActiveTab} />

      <ReportFilterBar
        filters={filters}
        onChange={handleFilterChange}
        onReset={() => setFilters(INITIAL_FILTERS)}
        onExport={handleExport}
        employees={employees}
        canViewAll={canViewAll}
        showStatus={activeTab === 'quotations'}
      />

      {loading ? (
        <Loader text="Generating report..." />
      ) : activeTab === 'quotations' ? (
        <QuotationReportTab data={reportData} />
      ) : activeTab === 'follow-ups' ? (
        <FollowUpReportTab data={reportData} />
      ) : activeTab === 'leads' ? (
        <LeadReportTab data={reportData} />
      ) : (
        <EmployeeReportTab data={reportData} />
      )}
    </div>
  );
}

export default ReportsPage;
