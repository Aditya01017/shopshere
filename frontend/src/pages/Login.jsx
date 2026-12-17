import { useContext, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { api } from '../api';
import '../styles/auth.css';

function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useContext(AuthContext);
  const navigate = useNavigate();
  const location = useLocation();

  async function handleSubmit(event) {
    event.preventDefault(); // stop the browser from reloading the page
    setError('');
    setLoading(true);
    try {
      const user = await api('/auth/login', { method: 'POST', body: { email, password } });
      login(user);
      // Go back to the page that sent us here (e.g. checkout), or to the home page.
      if (location.state && location.state.from) {
        navigate(location.state.from);
      } else {
        navigate('/');
      }
    } catch (err) {
      setError(err.message);
    }
    setLoading(false);
  }

  return (
    <div className="auth-container">
      <form onSubmit={handleSubmit} className="panel auth-form">
        <h1>Log in</h1>
        <p className="auth-sub">See your orders and check out faster.</p>
        {error && <p role="alert" className="notice notice-error">{error}</p>}
        <label className="field">
          Email
          <input className="input" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="field">
          Password
          <input className="input" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <button type="submit" className="btn btn-block" disabled={loading}>
          {loading ? 'Logging in…' : 'Log in'}
        </button>
        <p className="auth-switch">New here? <Link to="/register" className="text-link">Create an account</Link></p>
      </form>
    </div>
  );
}

export default Login;
