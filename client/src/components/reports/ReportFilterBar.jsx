import { Download, RotateCcw } from 'lucide-react';
import { QUOTATION_STATUSES } from '../../config/constants';
import Button from '../common/Button';
import FilterBar from '../common/FilterBar';
import Input from '../common/Input';
import Select from '../common/Select';
import './ReportFilterBar.css';

export function ReportFilterBar({
  filters,
  onChange,
  onReset,
  onExport,
  employees = [],
  canViewAll = false,
  showStatus = false,
}) {
  return (
    <FilterBar>
      <div className="filter-bar-item">
        <Input
          label="From Date"
          type="date"
          value={filters.fromDate}
          onChange={(e) => onChange('fromDate', e.target.value)}
        />
      </div>
      <div className="filter-bar-item">
        <Input
          label="To Date"
          type="date"
          value={filters.toDate}
          onChange={(e) => onChange('toDate', e.target.value)}
        />
      </div>

      {canViewAll && (
        <div className="filter-bar-item">
          <Select
            label="Employee"
            value={filters.assignedTo}
            onChange={(e) => onChange('assignedTo', e.target.value)}
            placeholder="All Employees"
            options={employees.map((emp) => ({ value: emp._id, label: emp.name }))}
          />
        </div>
      )}

      {showStatus && (
        <div className="filter-bar-item">
          <Select
            label="Status"
            value={filters.status}
            onChange={(e) => onChange('status', e.target.value)}
            placeholder="All Statuses"
            options={QUOTATION_STATUSES}
          />
        </div>
      )}

      <div
        className="flex items-center gap-sm"
        style={{ marginLeft: 'auto', paddingTop: '1.15rem' }}
      >
        <Button variant="secondary" size="sm" onClick={onReset}>
          <RotateCcw size={14} />
          <span>Reset</span>
        </Button>
        {onExport && (
          <Button size="sm" onClick={onExport}>
            <Download size={14} />
            <span>Export CSV</span>
          </Button>
        )}
      </div>
    </FilterBar>
  );
}

export default ReportFilterBar;
