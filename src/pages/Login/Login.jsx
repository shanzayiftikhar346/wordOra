import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Mail, Lock, ArrowRight, X } from 'lucide-react';

import illustration from '../../assets/illus.png';
import loginimg from '../../assets/loginback.png';

// import { loginUser } from '../../services/authService';
import { loginUser, logoutUser } from '../../services/authService';

import './Login.css';

function Login({ isModal = false, onClose, onSwitch, onSuccess }) {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Login form validation
  const handleLogin = async (e) => {
    e.preventDefault();

    if (!email.trim() && !password.trim()) {
      setError('Please enter your email address and password.');
      return;
    }

    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }

    if (!password.trim()) {
      setError('Please enter your password.');
      return;
    }

    if (!/\S+@\S+\.\S+/.test(email)) {
      setError('Please enter a valid email address.');
      return;
    }

    // Ask the server to log in
    setLoading(true);
    try {
      await loginUser({
        email: email.trim(),
        password,
        remember: rememberMe,
      });

      if (isModal) {
        // Popup inside the editor: close it and stay on the document
        if (onSuccess) onSuccess();
      } else {
        // Full login page: go to the dashboard
        navigate('/dashboard');
      }
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  // In popup mode, links switch the popup content instead of changing the page
    // "Continue as guest": no account. Documents stay in this browser.
  const continueAsGuest = async () => {
    if (isModal) {
      onClose(); // popup inside the editor: just close it
      return;
    }
    await logoutUser(); // makes sure nobody stays signed in
    navigate('/dashboard');
  };

  // In popup mode, links switch the popup content instead of changing the page
  const goTo = (e, view) => {
    if (!isModal) return;

    e.preventDefault();

    if (typeof onSwitch === 'function') {
      onSwitch(view);
    }
  };

  const cardContent = (
    <>
      <div className="brand">
        <div className="brand-logo">W</div>
        <div>
          <h1>Word Ora</h1>
          <p>Create. Edit. Collaborate.</p>
        </div>
      </div>

      <div className="welcome-text">
        <h2>Welcome Back!</h2>
        <p>Sign in to continue to Word Ora</p>
      </div>

      <form onSubmit={handleLogin}>
        {/* Email */}
        <div className="input-container">
          <Mail size={22} />
          <input
            type="email"
            placeholder="Enter email address"
            id="email"
            value={email}
            onChange={(e) => { setEmail(e.target.value); setError(''); }}
          />
        </div>

        {/* Password */}
        <div className="input-container">
          <Lock size={22} />
          <input
            type={showPassword ? 'text' : 'password'}
            placeholder="Enter password"
            id="password"
            value={password}
            onChange={(e) => { setPassword(e.target.value); setError(''); }}
          />
          <button
            type="button"
            className="toggle-password"
            onClick={() => setShowPassword(!showPassword)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? <EyeOff size={21} /> : <Eye size={21} />}
          </button>
        </div>

        <div className="login-options">
          <label>
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
            />
            Remember Me
          </label>
          <a href="/forgot-password" onClick={(e) => goTo(e, 'forgot')}>Forgot Password?</a>
        </div>

        {error && <p className="error-message" role="alert">{error}</p>}

        <button type="submit" className="login-button" disabled={loading}>
          Login <ArrowRight size={18} />
        </button>

        <div className="divider"><span></span><p>or</p><span></span></div>
        <button type="button" className="google-button" onClick={continueAsGuest}>
          Continue as guest
        </button>

        <p className="login-footer">
          Don't have an account?
          <a href="/signup" onClick={(e) => goTo(e, 'signup')}>Sign Up</a>
        </p>
      </form>
    </>
  );

  // Popup version: only the card, floating over the editor
  if (isModal) {
    return (
      <div
        className="auth-overlay"
        onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
      >
        <div className="login-card in-modal" role="dialog" aria-modal="true">
          <button className="auth-close" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
          {cardContent}
        </div>
      </div>
    );
  }

  // Full page version (unchanged)
  return (
    <div className="login-page" style={{ backgroundImage: `url(${loginimg})` }}>
      <div className="login-illustration">
        <img src={illustration} alt="Word Ora illustration" />
      </div>
      <div className="login-card">{cardContent}</div>
    </div>
  );
}

export default Login;