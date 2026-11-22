// FieldDialog.jsx — one small reusable dialog for the simple Insert features
// (bookmark, cross-reference, SmartArt, WordArt, online video).
// Uses the same .dialog / .link-field classes as the existing Link dialog.
import { useState, useEffect } from 'react';

// fields: [{ name, label, type: 'text'|'textarea'|'select', options?: [{value,label}], placeholder?, value? }]
function FieldDialog({ title, fields, submitLabel = 'OK', validate, onSubmit, onClose }) {
  const [values, setValues] = useState(() =>
    Object.fromEntries(fields.map((f) => [f.name, f.value ?? (f.options ? f.options[0].value : '')]))
  );
  const [error, setError] = useState('');

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const set = (name, value) => {
    setValues((v) => ({ ...v, [name]: value }));
    setError('');
  };

  const submit = (e) => {
    e.preventDefault();
    const problem = validate ? validate(values) : '';
    if (problem) {
      setError(problem);
      return;
    }
    onSubmit(values);
  };

  return (
    <div className="dialog-overlay">
      <form className="dialog" role="dialog" aria-modal="true" onSubmit={submit}>
        <h3>{title}</h3>

        {fields.map((f, i) => (
          <label className="link-field" key={f.name}>
            <span>{f.label}</span>

            {f.type === 'select' && (
              <select value={values[f.name]} onChange={(e) => set(f.name, e.target.value)}>
                {f.options.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            )}

            {f.type === 'textarea' && (
              <textarea
                rows={4}
                autoFocus={i === 0}
                placeholder={f.placeholder}
                value={values[f.name]}
                onChange={(e) => set(f.name, e.target.value)}
              />
            )}

            {(!f.type || f.type === 'text') && (
              <input
                type="text"
                autoFocus={i === 0}
                placeholder={f.placeholder}
                value={values[f.name]}
                onChange={(e) => set(f.name, e.target.value)}
              />
            )}
          </label>
        ))}

        <div className="link-error">{error}</div>

        <div className="dialog-buttons">
          <button type="submit" className="dialog-primary">{submitLabel}</button>
          <button type="button" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </div>
  );
}

export default FieldDialog;
