import { useState } from 'react';

import { Dialog } from '../ui/Dialog';
import { Button } from '../ui/Button';

interface ConfirmationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  onConfirm: () => void | Promise<void>;
}

export function ConfirmationDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Confirm',
  onConfirm,
}: ConfirmationDialogProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleConfirm() {
    if (loading) return;

    setLoading(true);
    setError('');

    try {
      await onConfirm();
      onOpenChange(false);
    } catch {
      setError('Operation failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  function handleOpenChange(nextOpen: boolean) {
    if (loading) return;

    setError('');
    onOpenChange(nextOpen);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={handleOpenChange}
      title={title}
      description={description}
    >
      {error && (
        <p role="alert" className="mb-4 text-sm text-danger">
          {error}
        </p>
      )}

      <div className="flex justify-end gap-3">
        <Button
          variant="outline"
          disabled={loading}
          onClick={() => handleOpenChange(false)}
        >
          Cancel
        </Button>

        <Button
          variant="danger"
          loading={loading}
          onClick={() => {
            void handleConfirm();
          }}
        >
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  );
}