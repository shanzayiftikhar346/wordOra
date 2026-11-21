import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import loginimg from '../../assets/loginback.png';
import { registerUser } from '../../services/authService';
import './Signup.css';

function Signup({ isModal = false, onClose, onSwitch, onSuccess }) {

  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const goTo = (e, view) => {
    if (!isModal) return;

    e.preventDefault();

    if (typeof onSwitch === 'function') {
      onSwitch(view);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (password !== confirmPassword) {
      setError('Passwords do not match!');
      return;
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    setError('');
    setLoading(true);

    // Ask the server to create the account (it also signs the user in)
    try {
      await registerUser({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
      });

      if (isModal) {
        // Popup inside the editor: close it and stay on the document
        if (onSuccess) onSuccess();
      } else {
        // Full signup page: go to the dashboard
        navigate('/dashboard');
      }
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  const card = (
    <div className={`signup-card ${isModal ? 'in-modal' : ''}`}>

      {isModal && (
        <button
          type="button"
          className="auth-close"
          onClick={onClose}
          aria-label="Close"
        >
          <X size={20} />
        </button>
      )}

      <h1>Create Account</h1>
      <p>Join WordOra and start creating documents.</p>

      <form onSubmit={handleSubmit}>

        <div className="form-group">
          <label htmlFor="fullname">Full Name</label>
          <input
            type="text"
            id="fullname"
            placeholder="Enter your full name"
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              setError('');
            }}
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="email">Email Address</label>
          <input
            type="email"
            id="email"
            placeholder="Enter your email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError('');
            }}
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="password">Password</label>
          <input
            type="password"
            id="password"
            placeholder="Create a password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setError('');
            }}
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="confirmPassword">Confirm Password</label>
          <input
            type="password"
            id="confirmPassword"
            placeholder="Confirm your password"
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              setError('');
            }}
            required
          />
        </div>

        {error && (
          <p className="error-message">{error}</p>
        )}

        <button type="submit" disabled={loading}>
          Create Account
        </button>

      </form>

      <p className="login-link">
        Already have an account?{' '}
        <a href="/login" onClick={(e) => goTo(e, 'login')}>
          Login
        </a>
      </p>

    </div>
  );

  if (isModal) {
    return (
      <div
        className="auth-overlay"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget && onClose) {
            onClose();
          }
        }}
      >
        {card}
      </div>
    );
  }

  return (
    <div
      className="signup-page"
      style={{ backgroundImage: `url(${loginimg})` }}
    >
      {card}
    </div>
  );
}

export default Signup;