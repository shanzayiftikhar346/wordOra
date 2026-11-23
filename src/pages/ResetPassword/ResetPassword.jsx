import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Lock, ArrowLeft } from 'lucide-react';
import loginimg from '../../assets/loginback.png';
import { resetPassword } from '../../services/authService';
import '../ForgotPassword/ForgotPassword.css';
import './AuthMessages.css';

// The page that the link in the "reset password" email opens: /reset-password/:token
function ResetPassword() {
  const { token } = useParams();
  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match!');
      return;
    }

    setError('');
    setLoading(true);

    try {
      await resetPassword(token, password);
      setDone(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const goToLogin = (e) => {
    e.preventDefault();
    navigate('/login');
  };

  return (
    <div className="forgot-page" style={{ backgroundImage: `url(${loginimg})` }}>
      <div className="forgot-card">
        <div className="forgot-brand">
          <div className="forgot-logo">W</div>
          <div>
            <h1>Word Ora</h1>
            <p>Create. Edit. Collaborate.</p>
          </div>
        </div>

        <div className="forgot-heading">
          <h2>Choose a new password</h2>
          <p>Enter a new password for your WordOra account.</p>
        </div>

        {done ? (
          <form onSubmit={goToLogin}>
            <p className="auth-success-message" role="status">
              Your password was reset. You can now log in with it.
            </p>
            <button type="submit">Go to Login</button>
          </form>
        ) : (
          <form onSubmit={handleSubmit}>
            <label htmlFor="new-password">New Password</label>
            <div className="forgot-input">
              <Lock size={21} />
              <input
                type="password"
                id="new-password"
                placeholder="At least 8 characters"
                autoComplete="new-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError('');
                }}
                required
              />
            </div>

            <label htmlFor="confirm-password">Confirm Password</label>
            <div className="forgot-input">
              <Lock size={21} />
              <input
                type="password"
                id="confirm-password"
                placeholder="Type it again"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => {
                  setConfirm(e.target.value);
                  setError('');
                }}
                required
              />
            </div>

            {error && (
              <p className="error-message" role="alert">
                {error}
              </p>
            )}

            <button type="submit" disabled={loading}>
              Reset Password
            </button>
          </form>
        )}

        <a href="/login" className="back-login" onClick={goToLogin}>
          <ArrowLeft size={17} />
          Back to Login
        </a>
      </div>
    </div>
  );
}

export default ResetPassword;
