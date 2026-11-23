import { useState, useEffect } from 'react';
import './App.css';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';

import Login from './pages/Login/Login';
import ForgotPassword from './pages/ForgotPassword/ForgotPassword';
import Signup from './pages/Signup/Signup';
import Dashboard from './pages/Dashboard/Dashboard';
import Editor from './pages/Editor/Editor';
import FileDemo from './pages/Editor/FileDemo';
import Settings from './pages/Settings/Settings';
import ResetPassword from './pages/ResetPassword/ResetPassword';
import SharedDocument from './pages/SharedDocument/SharedDocument';

import Toaster from './components/Toaster';
import { getSession, refreshSession } from './services/authService';

// "/" sends signed-in users to the dashboard and guests to the login page
function HomeRedirect() {
  return <Navigate to={getSession() ? '/dashboard' : '/login'} replace />;
}

// If the server says the login ended, go to the login page
function SessionWatcher() {
  const navigate = useNavigate();

  useEffect(() => {
    const onExpired = () => navigate('/login');
    window.addEventListener('wordora:session-expired', onExpired);
    return () => window.removeEventListener('wordora:session-expired', onExpired);
  }, [navigate]);

  return null;
}

function App() {
  // If this browser remembers a signed-in user, ask the server if that is
  // still true before showing any page. Guests do not wait for anything.
  const [ready, setReady] = useState(() => getSession() === null);

  useEffect(() => {
    if (ready) return;
    let active = true;
    refreshSession().finally(() => {
      if (active) setReady(true);
    });
    return () => {
      active = false;
    };
  }, [ready]);

  if (!ready) return null;

  return (
    <BrowserRouter>
      <SessionWatcher />
      <Toaster />
      <Routes>
        <Route path="/" element={<HomeRedirect />} />
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/editor" element={<Editor />} />
        <Route path="/editor/:id" element={<Editor />} />
        <Route path="/file-demo" element={<FileDemo />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/reset-password/:token" element={<ResetPassword />} />
        <Route path="/shared/:token" element={<SharedDocument />} />

      </Routes>
    </BrowserRouter>
  );
}

export default App;