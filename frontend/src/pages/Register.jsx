import { useContext, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { api } from '../api';
import '../styles/auth.css';

function Register() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useContext(AuthContext);
  const navigate = useNavigate();

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      // The server answers with the new user and a login token, so we log them in straight away.
      const user = await api('/auth/register', { method: 'POST', body: { name, email, password } });
      login(user);
      navigate('/');
    } catch (err) {
      setError(err.message);
    }
    setLoading(false);
  }

  return (
    <div className="auth-container">
      <form onSubmit={handleSubmit} className="panel auth-form">
        <h1>Create an account</h1>
        <p className="auth-sub">Use a made-up email if you like. This is a demo store.</p>
        {error && <p role="alert" className="notice notice-error">{error}</p>}
        <label className="field">
          Full name
          <input className="input" type="text" autoComplete="name" maxLength={100} required value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="field">
          Email
          <input className="input" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="field">
          Password
          <input className="input" type="password" autoComplete="new-password" minLength={8} maxLength={128} required value={password} onChange={(e) => setPassword(e.target.value)} />
          <span className="field-hint">At least 8 characters.</span>
        </label>
        <button type="submit" className="btn btn-block" disabled={loading}>
          {loading ? 'Creating account…' : 'Create account'}
        </button>
        <p className="auth-switch">Already have an account? <Link to="/login" className="text-link">Log in</Link></p>
      </form>
    </div>
  );
}

export default Register;
