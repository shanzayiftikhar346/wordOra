import { Mail, ArrowLeft, X } from 'lucide-react';
import loginimg from '../../assets/loginback.png';
import './ForgotPassword.css';

function ForgotPassword({ isModal = false, onClose, onSwitch }) {

  const goTo = (e, view) => {
    if (!isModal) return;
    e.preventDefault();
    onSwitch(view);
  };

  const card = (
    <div className={`forgot-card ${isModal ? 'in-modal' : ''}`}>

      {isModal && (
        <button type="button" className="auth-close" onClick={onClose} aria-label="Close">
          <X size={20} />
        </button>
      )}

      <div className="forgot-brand">
        <div className="forgot-logo">W</div>
        <div>
          <h1>Word Ora</h1>
          <p>Create. Edit. Collaborate.</p>
        </div>
      </div>

      <div className="forgot-heading">
        <h2>Forgot Password?</h2>
        <p>
          Don't worry! Enter your email address and
          we'll help you reset your password.
        </p>
      </div>

      <form>
        <label htmlFor="email">Email Address</label>

        <div className="forgot-input">
          <Mail size={21} />
          <input type="email" id="email" placeholder="Enter your email address" required />
        </div>

        <button type="submit">Send Reset Link</button>
      </form>

      <a href="/login" className="back-login" onClick={(e) => goTo(e, 'login')}>
        <ArrowLeft size={17} />
        Back to Login
      </a>
    </div>
  );

  if (isModal) {
    return (
      <div
        className="auth-overlay"
        onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
      >
        {card}
      </div>
    );
  }

  return (
    <div className="forgot-page" style={{ backgroundImage: `url(${loginimg})` }}>
      {card}
    </div>
  );
}

export default ForgotPassword;