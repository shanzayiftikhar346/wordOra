import loginimg from '../../assets/loginback.png';
import './Signup.css';

function Signup() {
  return (
    <div
      className="signup-page"
      style={{ backgroundImage: `url(${loginimg})` }}
    >
      <div className="signup-card">

        <h1>Create Account</h1>
        <p>Join WordOra and start creating documents.</p>

        <form>

          <div className="form-group">
            <label htmlFor="fullname">Full Name</label>
            <input
              type="text"
              id="fullname"
              placeholder="Enter your full name"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="email">Email Address</label>
            <input
              type="email"
              id="email"
              placeholder="Enter your email"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              type="password"
              id="password"
              placeholder="Create a password"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="confirmPassword">
              Confirm Password
            </label>
            <input
              type="password"
              id="confirmPassword"
              placeholder="Confirm your password"
              required
            />
          </div>

          <button type="submit">Create Account</button>

        </form>

        <p className="login-link">
          Already have an account? <a href="/login">Login</a>
        </p>

      </div>

    </div>
  );
}

export default Signup;
