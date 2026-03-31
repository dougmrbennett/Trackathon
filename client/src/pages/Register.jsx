import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export default function Register() {
  const [form, setForm] = useState({ email: '', password: '', username: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { register, user } = useAuth();
  const navigate = useNavigate();

  if (user) { navigate('/dashboard'); return null; }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 6) { setError('Password must be at least 6 characters'); return; }
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(form.username)) {
      setError('Username must be 3-20 characters, letters/numbers/underscores only');
      return;
    }
    setLoading(true);
    try {
      await register(form.email, form.password, form.username);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));

  return (
    <div className="min-h-[80vh] flex items-center justify-center">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-[#1A1A1A] mb-2">Join Trackathon</h1>
          <p className="text-[#6B6B6B]">Start tracking the things you love</p>
        </div>

        <div className="card space-y-4">
          <a
            href="/api/auth/google"
            className="flex items-center justify-center gap-3 bg-white text-[#1A1A1A] font-semibold px-4 py-2.5 rounded-md border border-[#E5E5E5] hover:bg-[#F7F7F7] transition-colors w-full"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            Sign up with Google
          </a>

          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-[#E5E5E5]" />
            <span className="text-[#6B6B6B] text-xs">or</span>
            <div className="flex-1 h-px bg-[#E5E5E5]" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="text-sm text-[#6B6B6B] block mb-1">Username</label>
              <input className="input" value={form.username} onChange={set('username')} required placeholder="yourusername" pattern="[a-zA-Z0-9_]{3,20}" />
            </div>
            <div>
              <label className="text-sm text-[#6B6B6B] block mb-1">Email</label>
              <input type="email" className="input" value={form.email} onChange={set('email')} required placeholder="you@example.com" />
            </div>
            <div>
              <label className="text-sm text-[#6B6B6B] block mb-1">Password</label>
              <input type="password" className="input" value={form.password} onChange={set('password')} required placeholder="Min. 6 characters" minLength={6} />
            </div>

            {error && <p className="text-[#EF4444] text-sm">{error}</p>}

            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? 'Creating account…' : 'Create Account'}
            </button>
          </form>
        </div>

        <p className="text-center text-[#6B6B6B] text-sm mt-4">
          Already have an account?{' '}
          <Link to="/login" className="text-[#1A1A1A] font-medium hover:text-[#6B6B6B] underline">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
