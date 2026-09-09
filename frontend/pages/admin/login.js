import { useState } from 'react';
import { useRouter } from 'next/router';
import api from '../../lib/api';

export default function AdminLogin() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [twoFactorRequired, setTwoFactorRequired] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const payload = { email, password };
      if (twoFactorRequired) payload.two_factor_code = twoFactorCode;

      const res = await api.post('/auth/login', payload);
      // Save token and user info
      localStorage.setItem('token', res.data.token);
      localStorage.setItem('user', JSON.stringify(res.data.user));
      router.push('/admin');
    } catch (err) {
      if (err.response?.data?.two_factor_required) {
        setTwoFactorRequired(true);
        setError('Enter your two-factor authentication code');
      } else {
        setError(err.response?.data?.message || 'Login failed');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center">
      <div className="max-w-md w-full bg-white rounded-xl shadow-md p-8">
        <h1 className="text-2xl font-bold text-blue-900 mb-6">Admin Login</h1>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-gray-300 rounded-lg p-2"
              required
              disabled={twoFactorRequired}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border border-gray-300 rounded-lg p-2"
              required
              disabled={twoFactorRequired}
            />
          </div>
          {twoFactorRequired && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Two-Factor Code</label>
              <input
                type="text"
                value={twoFactorCode}
                onChange={(e) => setTwoFactorCode(e.target.value)}
                placeholder="6-digit code from authenticator app"
                className="w-full border border-gray-300 rounded-lg p-2 tracking-widest text-center"
                required
                autoFocus
              />
            </div>
          )}
          {error && <p className="text-red-500 text-sm">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-900 text-white py-2 rounded-lg hover:bg-blue-800 disabled:opacity-50"
          >
            {loading ? 'Logging in...' : twoFactorRequired ? 'Verify Code' : 'Login'}
          </button>
          {twoFactorRequired && (
            <button
              type="button"
              onClick={() => {
                setTwoFactorRequired(false);
                setTwoFactorCode('');
              }}
              className="w-full text-sm text-gray-500 hover:text-gray-700"
            >
              ← Back to email/password
            </button>
          )}
        </form>
      </div>
    </div>
  );
}