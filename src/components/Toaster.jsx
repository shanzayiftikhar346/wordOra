import { useEffect, useState, useRef } from 'react';
import { X } from 'lucide-react';
import { NOTIFY_EVENT } from '../utils/notify';
import './Toaster.css';

const MAX_VISIBLE = 3;
const LIFETIME_MS = 7000;

// Shows the messages sent with notify(). Mounted once, in App.jsx.
function Toaster() {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(1);

  useEffect(() => {
    const onNotify = (event) => {
      const { text, kind } = event.detail;
      const id = nextId.current++;

      setToasts((list) => [...list.slice(-(MAX_VISIBLE - 1)), { id, text, kind }]);

      window.setTimeout(() => {
        setToasts((list) => list.filter((toast) => toast.id !== id));
      }, LIFETIME_MS);
    };

    window.addEventListener(NOTIFY_EVENT, onNotify);
    return () => window.removeEventListener(NOTIFY_EVENT, onNotify);
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div className="wo-toaster" role="region" aria-label="Notifications">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`wo-toast ${toast.kind}`}
          role={toast.kind === 'error' ? 'alert' : 'status'}
        >
          <span>{toast.text}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setToasts((list) => list.filter((t) => t.id !== toast.id))}
          >
            <X size={15} />
          </button>
        </div>
      ))}
    </div>
  );
}

export default Toaster;
