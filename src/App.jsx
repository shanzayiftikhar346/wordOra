import { useState, useEffect } from 'react';
import './App.css';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

import Login from './pages/Login/Login';
import ForgotPassword from './pages/ForgotPassword/ForgotPassword';
import Signup from './pages/Signup/Signup';
import Dashboard from './pages/Dashboard/Dashboard';
import Editor from './pages/Editor/Editor';
import FileDemo from './pages/Editor/FileDemo';
import Settings from './pages/Settings/Settings';

import { getSession, refreshSession } from './services/authService';

// "/" sends signed-in users to the dashboard and guests to the login page
function HomeRedirect() {
  return <Navigate to={getSession() ? '/dashboard' : '/login'} replace />;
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

      </Routes>
    </BrowserRouter>
  );
}

export default App;