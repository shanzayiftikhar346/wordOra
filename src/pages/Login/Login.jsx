import { useState } from 'react';
import { Eye, EyeOff, Mail, Lock, ArrowRight } from 'lucide-react';

import illustration from '../../assets/illus.png';
import loginimg from '../../assets/loginback.png';

import './Login.css';
function Login() {
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  // Login form validation
  const handleLogin = (e) => {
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

    // Temporary message until authentication is connected
    setError('Invalid email or password. Please try again.');
  };

  return (
    <div
      className="login-page"
      style={{ backgroundImage: `url(${loginimg})` }}
    >
      {/* Left illustration section */}
      <div className="login-illustration">
        <img src={illustration} alt="Word Ora illustration" />
      </div>

      {/* Right login card */}
      <div className="login-card">

        {/* Logo and brand */}
        <div className="brand">
          <div className="brand-logo">W</div>

          <div>
            <h1>Word Ora</h1>
            <p>Create. Edit. Collaborate.</p>
          </div>
        </div>

        {/* Welcome text */}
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
              onChange={(e) => {
                setEmail(e.target.value);
                setError('');
              }}
            />
          </div>

          {/* Password */}
          <div className="input-container">
            <Lock size={22} />

            <input
              type={showPassword ? "text" : "password"}
              placeholder="Enter password"
              id="password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setError('');
              }}
            />

            <button
              type="button"
              className="toggle-password"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={21} /> : <Eye size={21} />}
            </button>
          </div>

          {/* Remember and Forgot */}
          <div className="login-options">
            <label>
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
              />
              Remember Me
            </label>

            <a href="/forgot-password">Forgot Password?</a>
          </div>

          {/* Error message */}
          {error && (
            <p className="error-message" role="alert">
              {error}
            </p>
          )}
          {/* Divider */}
          <div className="divider">
            <span></span>
            <p>or</p>
            <span></span>
          </div>

          {/* Google button */}
          <button type="button" className="google-button">
            <span className="google-letter">G</span>
            Continue with Google
          </button>

          {/* Sign up */}
          <p className="login-footer">
            Don't have an account?
            <a href="/signup">Sign Up</a>
          </p>

        </form>
      </div>
    </div>
  );
}

export default Login;
