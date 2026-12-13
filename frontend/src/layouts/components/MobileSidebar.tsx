import * as Dialog from '@radix-ui/react-dialog';

import { X } from 'lucide-react';

import type { Role } from '../../constants/roles';

import Sidebar from './Sidebar';

interface MobileSidebarProps {
  role: Role;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCloseAutoFocus?: (event: Event) => void;
}

export default function MobileSidebar({
  role,
  open,
  onOpenChange,
  onCloseAutoFocus,
}: MobileSidebarProps) {
  return (
    <Dialog.Root
      open={open}
      onOpenChange={onOpenChange}
    >
      <Dialog.Portal>
        <Dialog.Overlay
          className="fixed inset-0 z-50 bg-black/50"
        />

        <Dialog.Content
          onCloseAutoFocus={onCloseAutoFocus}
          className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col bg-surface shadow-xl"
        >
          <Dialog.Title className="sr-only">
            Navigation menu
          </Dialog.Title>

          <Dialog.Description className="sr-only">
            Navigate through your portal.
          </Dialog.Description>

          <Dialog.Close
            aria-label="Close navigation"
            className="absolute right-3 top-5 z-10 rounded-button p-1 text-muted"
          >
            <X size={20} />
          </Dialog.Close>

          <Sidebar
            role={role}
            mobile
            onNavigate={() => onOpenChange(false)}
          />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}