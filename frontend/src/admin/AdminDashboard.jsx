import { useContext, useEffect, useState } from 'react';
import { AuthContext } from '../context/AuthContext';
import AdminNav from '../components/AdminNav';
import { clubColor } from '../utils/clubColors';
import { formatPrice } from '../utils/format';
import { api } from '../api';
import '../styles/admin.css';

function AdminDashboard() {
  const { user } = useContext(AuthContext);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');
  const [clubName, setClubName] = useState('');
  const [clubMessage, setClubMessage] = useState('');
  const [clubError, setClubError] = useState('');

  useEffect(() => {
    api('/analytics', { token: user.token }).then(setStats).catch((err) => setError(err.message));
  }, [user]);

  async function handleAddClub(event) {
    event.preventDefault();
    setClubMessage('');
    setClubError('');
    try {
      const club = await api('/clubs', { method: 'POST', token: user.token, body: { name: clubName } });
      setClubMessage(`Added ${club.name}. It now appears in the shop filter and the product form.`);
      setClubName('');
    } catch (err) {
      setClubError(err.message);
    }
  }

  return (
    <>
      <div className="admin-header">
        <div>
          <h1 className="page-title">Admin</h1>
          <p className="muted">Signed in as {user.name}</p>
        </div>
      </div>
      <AdminNav />

      {error && <p role="alert" className="notice notice-error">{error}</p>}
      {!stats && !error && <p className="muted">Loading figures…</p>}

      {stats && (
        <>
          <dl className="stat-grid">
            <div className="stat"><dt>Revenue</dt><dd>{formatPrice(stats.totalRevenue)}</dd></div>
            <div className="stat"><dt>Orders</dt><dd>{stats.totalOrders}</dd></div>
            <div className="stat"><dt>Products</dt><dd>{stats.totalProducts}</dd></div>
            <div className="stat"><dt>Customers</dt><dd>{stats.totalCustomers}</dd></div>
          </dl>

          <section className="admin-section">
            <h2>Sales by club</h2>
            {stats.salesByClub.length === 0 && (
              <p className="empty-state">No paid orders yet. Sales appear here once a test payment goes through.</p>
            )}
            {stats.salesByClub.length > 0 && (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Club</th>
                      <th className="num">Units sold</th>
                      <th className="num">Revenue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.salesByClub.map((row) => (
                      <tr key={row.clubName}>
                        <td><span className="product-club" style={{ color: clubColor(row.clubName).ink }}>{row.clubName}</span></td>
                        <td className="num">{row.unitsSold}</td>
                        <td className="num">{formatPrice(row.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      <section className="admin-section panel">
        <h2>Add a club or fest</h2>
        <p className="muted">New clubs show up in the product form straight away, and in the shop once they have a product.</p>
        <form onSubmit={handleAddClub} className="inline-form">
          <input
            type="text" required maxLength={80} placeholder="e.g. Quizzing Society" aria-label="Club or fest name"
            className="input" value={clubName} onChange={(e) => setClubName(e.target.value)}
          />
          <button type="submit" className="btn">Add club</button>
        </form>
        {clubMessage && <p role="status" className="notice notice-success" style={{ marginTop: '12px' }}>{clubMessage}</p>}
        {clubError && <p role="alert" className="notice notice-error" style={{ marginTop: '12px' }}>{clubError}</p>}
      </section>
    </>
  );
}

export default AdminDashboard;
