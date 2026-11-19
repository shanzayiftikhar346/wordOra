import { useEffect } from 'react';

// Shown when a guest tries a feature that needs an account
function SignInRequiredDialog({ feature, onLogin, onSignup, onClose }) {
  useEffect(() => {
    if (!feature) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [feature, onClose]);

  if (!feature) return null;

  return (
    <div className="dialog-overlay" onClick={onClose}>
      <div
        className="dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="locked-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 id="locked-title">Sign in required</h3>
        <p>
          {feature} is available when you are signed in. Guests can use the Home tab only,
          and cannot print or export.
        </p>

        <div className="dialog-buttons">
          <button className="dialog-primary" onClick={onLogin}>Log in</button>
          <button onClick={onSignup}>Sign up</button>
          <button onClick={onClose}>Not now</button>
        </div>
      </div>
    </div>
  );
}

export default SignInRequiredDialog;