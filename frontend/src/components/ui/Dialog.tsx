import type { ReactNode } from 'react';
import * as RadixDialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';

interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  children: ReactNode;
  trigger?: ReactNode;
}

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  trigger,
}: DialogProps) {
  return (
    <RadixDialog.Root
      open={open}
      onOpenChange={onOpenChange}
    >
      {trigger && (
        <RadixDialog.Trigger asChild>
          {trigger}
        </RadixDialog.Trigger>
      )}

      <RadixDialog.Portal>
        <RadixDialog.Overlay
          className="fixed inset-0 z-50 bg-black/50"
        />

        <RadixDialog.Content
          className="fixed left-1/2 top-1/2 z-50 max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-card border bg-surface p-6 shadow-xl"
        >
          <RadixDialog.Title
            className="pr-8 text-xl font-semibold"
          >
            {title}
          </RadixDialog.Title>

          <RadixDialog.Description
            className="mt-2 text-sm text-muted"
          >
            {description}
          </RadixDialog.Description>

          <RadixDialog.Close
            aria-label="Close dialog"
            className="absolute right-4 top-4 rounded-button p-1 text-muted"
          >
            <X size={20} />
          </RadixDialog.Close>

          <div className="mt-6">
            {children}
          </div>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}