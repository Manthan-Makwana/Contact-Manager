import * as AlertDialog from '@radix-ui/react-alert-dialog';
import { Button } from '@/components/ui/Button';

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
  onConfirm: () => void;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  loading = false,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="cx-overlay fixed inset-0 z-50 bg-[#18181B]/25" />
        <AlertDialog.Content className="cx-modal fixed left-1/2 top-1/2 z-50 w-[calc(100vw-32px)] max-w-[420px] rounded-[8px] border border-[#E4E4E7] bg-white p-6 shadow-[0_12px_32px_rgba(24,24,27,0.12)] focus:outline-none">
          <AlertDialog.Title className="text-[16px] font-semibold text-[#18181B] tracking-[-0.01em]">
            {title}
          </AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-[14px] text-[#71717A] leading-relaxed">
            {description}
          </AlertDialog.Description>
          <div className="mt-6 flex items-center justify-end gap-2.5">
            <AlertDialog.Cancel asChild>
              <Button variant="secondary" disabled={loading}>
                {cancelLabel}
              </Button>
            </AlertDialog.Cancel>
            <Button variant="danger" onClick={onConfirm} disabled={loading}>
              {loading ? 'Deleting...' : confirmLabel}
            </Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
