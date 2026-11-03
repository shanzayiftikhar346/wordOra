
import loginImage from './assets/loginback.png';
import illustration from './assets/illus.png';
import './Login.css'
function Login() {
  return (
   <div className="login-wrapper">
     <div
       className="login-page"
       style={{ backgroundImage: `url(${loginImage})` }}
      >
       <div className="login-illustration">
          <img src={illustration} alt="Login illustration" />
       </div>
        <div className="login-card">
           <h1>Hello!</h1>
           <p className="login-subtitle">
              Welcome back to Word Ora
          </p>

         <form>
          <label htmlFor="email">Email</label>
          <input
            type="email"
            id="email"
            placeholder="Enter your email"
          />

          <label htmlFor="password">Password</label>
          <input
            type="password"
            id="password"
            placeholder="Enter your password"
          />

          <button type="submit">Login</button>

          <p className="login-footer">
            Don't have an account? <a href="/signup">SignUp</a>
          </p>
        </form>
      </div>
    </div>
    </div>
  );
}

export default Login;
