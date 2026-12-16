import { useEffect, useState } from 'react';

export default function PasswordInput({ className = 'input', visibilityLabel = 'password', ...props }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!props.value) setVisible(false);
  }, [props.value]);

  return (
    <div className="password-field">
      <input {...props} className={className} type={visible ? 'text' : 'password'} />
      <button type="button" className="password-toggle" disabled={props.disabled}
        aria-label={`${visible ? 'Hide' : 'Show'} ${visibilityLabel}`}
        aria-controls={props.id} aria-pressed={visible}
        onClick={() => setVisible((previous) => !previous)}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
          strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
          <circle cx="12" cy="12" r="3" />
          {visible && <path d="m3 3 18 18" />}
        </svg>
      </button>
    </div>
  );
}
