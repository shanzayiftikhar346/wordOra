import { Mail, ArrowLeft } from 'lucide-react';
import loginimg from '../../assets/loginback.png';
import './ForgotPassword.css';

function ForgotPassword() {
  return (
    <div
      className="forgot-page"
      style={{ backgroundImage: `url(${loginimg})` }}
    >

      {/* Forgot Password Card */}
      <div className="forgot-card">

        {/* Brand */}
        <div className="forgot-brand">
          <div className="forgot-logo">W</div>

          <div>
            <h1>Word Ora</h1>
            <p>Create. Edit. Collaborate.</p>
          </div>
        </div>

        {/* Heading */}
        <div className="forgot-heading">
          <h2>Forgot Password?</h2>
          <p>
            Don't worry! Enter your email address and
            we'll help you reset your password.
          </p>
        </div>

        {/* Email Form */}
        <form>

          <label htmlFor="email">Email Address</label>

          <div className="forgot-input">
            <Mail size={21} />

            <input
              type="email"
              id="email"
              placeholder="Enter your email address"
              required
            />
          </div>

          <button type="submit">
            Send Reset Link
          </button>

        </form>

        {/* Back to Login */}
        <a href="/login" className="back-login">
          <ArrowLeft size={17} />
          Back to Login
        </a>

      </div>

    </div>
  );
}

export default ForgotPassword;