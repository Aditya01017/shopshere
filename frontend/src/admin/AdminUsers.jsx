import { useContext, useEffect, useState } from 'react';
import { AuthContext } from '../context/AuthContext';
import AdminNav from '../components/AdminNav';
import { formatDate } from '../utils/format';
import { api } from '../api';
import '../styles/admin.css';

function AdminUsers() {
  const { user } = useContext(AuthContext);
  const [users, setUsers] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/auth/users', { token: user.token }).then(setUsers).catch((err) => setError(err.message));
  }, [user]);

  return (
    <>
      <div className="admin-header">
        <h1 className="page-title">Users</h1>
      </div>
      <AdminNav />
      {error && <p role="alert" className="notice notice-error">{error}</p>}
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Joined</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.name}</td>
                <td>{u.email}</td>
                <td>
                  {u.role === 'admin' && <span className="status status-shipped">Admin</span>}
                  {u.role !== 'admin' && <span className="status status-delivered">Customer</span>}
                </td>
                <td>{formatDate(u.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default AdminUsers;
