import Card from '../common/Card';

export function EmployeeActivityWidget({ employees = [] }) {
  if (!employees.length) return null;

  return (
    <Card title="Employee Activity Overview">
      <div className="table-wrapper" style={{ border: 'none', background: 'transparent' }}>
        <table className="data-table">
          <thead>
            <tr>
              <th>Employee</th>
              <th>Quotations</th>
              <th>Won</th>
              <th>Pending Follow-ups</th>
              <th>Overdue</th>
            </tr>
          </thead>
          <tbody>
            {employees.map((emp) => (
              <tr key={emp.employeeId}>
                <td>
                  <div style={{ fontWeight: 600 }}>{emp.name}</div>
                  <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                    {emp.designation || emp.email}
                  </div>
                </td>
                <td>{emp.quotationsCount}</td>
                <td>{emp.wonCount}</td>
                <td>{emp.pendingFollowUps}</td>
                <td className={emp.overdueFollowUps > 0 ? 'text-danger' : ''}>
                  {emp.overdueFollowUps}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

export default EmployeeActivityWidget;
