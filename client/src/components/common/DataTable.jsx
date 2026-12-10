import EmptyState from './EmptyState';
import Loader from './Loader';
import './DataTable.css';

export function DataTable({
  columns = [],
  data = [],
  loading = false,
  rowKey = '_id',
  emptyTitle = 'No records found',
  emptyDescription,
  onRowClick,
}) {
  if (loading) {
    return (
      <div className="glass-table-wrap">
        <Loader text="Loading records..." />
      </div>
    );
  }

  if (!data.length) {
    return (
      <div className="glass-table-wrap">
        <EmptyState title={emptyTitle} description={emptyDescription} />
      </div>
    );
  }

  return (
    <div className="glass-table-wrap">
      <table className="glass-table">
        <thead>
          <tr>
            {columns.map((col) => (
              <th key={col.key} style={col.headerStyle}>
                {col.title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row, idx) => (
            <tr
              key={row[rowKey] || idx}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              style={onRowClick ? { cursor: 'pointer' } : undefined}
            >
              {columns.map((col) => (
                <td key={col.key} style={col.cellStyle}>
                  {col.render ? col.render(row) : row[col.key] ?? '—'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default DataTable;
