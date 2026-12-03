import { useToast } from '../lib/toast';

export function Toaster() {
  const toast = useToast();
  return (
    <div className="toaster" role="status" aria-live="polite">
      {toast && (
        <p key={toast.id} className="toast">
          {toast.text}
        </p>
      )}
    </div>
  );
}
