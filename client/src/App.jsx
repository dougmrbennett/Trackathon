import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import Nav from './components/Nav';
import Dashboard from './pages/Dashboard';
import Login from './pages/Login';
import Register from './pages/Register';
import SetupUsername from './pages/SetupUsername';
import ListDetail from './pages/ListDetail';
import Browse from './pages/Browse';
import NewList from './pages/NewList';
import PublicList from './pages/PublicList';
import UserProfile from './pages/UserProfile';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="flex items-center justify-center h-screen"><Spinner /></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (!user.username) return <Navigate to="/setup-username" replace />;
  return children;
}

function Spinner() {
  return (
    <div className="w-8 h-8 border-4 border-navy-700 border-t-green-500 rounded-full animate-spin" />
  );
}

function AppRoutes() {
  const { loading } = useAuth();
  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-navy-950">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-navy-700 border-t-green-500 rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-400 text-sm">Loading Trackathon…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-navy-950">
      <Nav />
      <main className="max-w-6xl mx-auto px-4 py-6">
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/setup-username" element={<SetupUsername />} />
          <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/lists/:id" element={<ProtectedRoute><ListDetail /></ProtectedRoute>} />
          <Route path="/browse" element={<Browse />} />
          <Route path="/new" element={<ProtectedRoute><NewList /></ProtectedRoute>} />
          <Route path="/shared/:id" element={<PublicList />} />
          <Route path="/user/:username" element={<UserProfile />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
