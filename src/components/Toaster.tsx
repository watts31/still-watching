import { hideToast, useToast } from '../lib/toast';

export function Toaster() {
  const toast = useToast();
  return (
    <div className="toaster" role="status" aria-live="polite">
      {toast && (
        <p key={toast.id} className={`toast${toast.action ? ' toast--action' : ''}`}>
          {toast.text}
          {toast.action && (
            <button
              type="button"
              className="toast__action"
              onClick={() => {
                toast.action!.run();
                hideToast();
              }}
            >
              {toast.action.label}
            </button>
          )}
        </p>
      )}
    </div>
  );
}
