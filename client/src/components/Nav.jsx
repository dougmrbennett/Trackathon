import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export default function Nav() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const isActive = (path) => location.pathname === path;

  return (
    <nav className="bg-navy-900 border-b border-navy-700 sticky top-0 z-50">
      <div className="max-w-6xl mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2 group">
            <div className="w-8 h-8 bg-green-500 rounded-lg flex items-center justify-center">
              <svg viewBox="0 0 24 24" className="w-5 h-5 text-white" fill="currentColor">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 14.5v-9l6 4.5-6 4.5z"/>
              </svg>
            </div>
            <span className="text-xl font-bold text-white tracking-tight group-hover:text-green-400 transition-colors">
              Track<span className="text-green-500">athon</span>
            </span>
          </Link>

          {/* Desktop nav */}
          <div className="hidden md:flex items-center gap-1">
            {user && (
              <>
                <NavLink to="/dashboard" active={isActive('/dashboard')}>Dashboard</NavLink>
                <NavLink to="/browse" active={isActive('/browse')}>Browse Lists</NavLink>
                <NavLink to="/new" active={isActive('/new')}>+ New List</NavLink>
              </>
            )}
            {!user && (
              <NavLink to="/browse" active={isActive('/browse')}>Browse Lists</NavLink>
            )}
          </div>

          {/* User menu */}
          <div className="hidden md:flex items-center gap-3">
            {user ? (
              <div className="relative">
                <button
                  onClick={() => setMenuOpen(!menuOpen)}
                  className="flex items-center gap-2 bg-navy-800 hover:bg-navy-700 px-3 py-2 rounded-lg transition-colors"
                >
                  <div className="w-7 h-7 bg-green-500 rounded-full flex items-center justify-center text-xs font-bold text-white">
                    {(user.username || user.email || '?')[0].toUpperCase()}
                  </div>
                  <span className="text-sm text-gray-200">{user.username}</span>
                  <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
                {menuOpen && (
                  <div className="absolute right-0 mt-2 w-48 bg-navy-800 border border-navy-600 rounded-xl shadow-lg overflow-hidden z-50">
                    <Link
                      to={`/user/${user.username}`}
                      className="block px-4 py-3 text-sm text-gray-200 hover:bg-navy-700 transition-colors"
                      onClick={() => setMenuOpen(false)}
                    >
                      Public Profile
                    </Link>
                    <button
                      onClick={() => { handleLogout(); setMenuOpen(false); }}
                      className="w-full text-left px-4 py-3 text-sm text-red-400 hover:bg-navy-700 transition-colors"
                    >
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex gap-2">
                <Link to="/login" className="btn-ghost text-sm">Sign In</Link>
                <Link to="/register" className="btn-primary text-sm">Get Started</Link>
              </div>
            )}
          </div>

          {/* Mobile menu button */}
          <button className="md:hidden p-2 text-gray-400" onClick={() => setMenuOpen(!menuOpen)}>
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={menuOpen ? 'M6 18L18 6M6 6l12 12' : 'M4 6h16M4 12h16M4 18h16'} />
            </svg>
          </button>
        </div>

        {/* Mobile menu */}
        {menuOpen && (
          <div className="md:hidden border-t border-navy-700 py-3 space-y-1">
            {user && (
              <>
                <MobileNavLink to="/dashboard" onClick={() => setMenuOpen(false)}>Dashboard</MobileNavLink>
                <MobileNavLink to="/browse" onClick={() => setMenuOpen(false)}>Browse Lists</MobileNavLink>
                <MobileNavLink to="/new" onClick={() => setMenuOpen(false)}>+ New List</MobileNavLink>
                <MobileNavLink to={`/user/${user.username}`} onClick={() => setMenuOpen(false)}>Profile</MobileNavLink>
                <button
                  onClick={() => { handleLogout(); setMenuOpen(false); }}
                  className="w-full text-left px-3 py-2 text-sm text-red-400 rounded-lg hover:bg-navy-800"
                >
                  Sign Out
                </button>
              </>
            )}
            {!user && (
              <>
                <MobileNavLink to="/browse" onClick={() => setMenuOpen(false)}>Browse Lists</MobileNavLink>
                <MobileNavLink to="/login" onClick={() => setMenuOpen(false)}>Sign In</MobileNavLink>
                <MobileNavLink to="/register" onClick={() => setMenuOpen(false)}>Get Started</MobileNavLink>
              </>
            )}
          </div>
        )}
      </div>
    </nav>
  );
}

function NavLink({ to, active, children }) {
  return (
    <Link
      to={to}
      className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
        active ? 'bg-navy-800 text-white' : 'text-gray-400 hover:text-white hover:bg-navy-800'
      }`}
    >
      {children}
    </Link>
  );
}

function MobileNavLink({ to, onClick, children }) {
  return (
    <Link
      to={to}
      onClick={onClick}
      className="block px-3 py-2 text-sm text-gray-200 rounded-lg hover:bg-navy-800 transition-colors"
    >
      {children}
    </Link>
  );
}
