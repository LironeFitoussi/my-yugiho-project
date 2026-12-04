import { XIcon } from 'lucide-react';
import { Dialog as DialogPrimitive } from 'radix-ui';
import { useRef, type ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/**
 * A responsive modal: a bottom sheet on narrow screens and a side panel from `md` up.
 * Radix provides the focus trap, Escape to close and focus return.
 */
export const Sheet = DialogPrimitive.Root;
export const SheetTitle = DialogPrimitive.Title;
export const SheetDescription = DialogPrimitive.Description;

export function SheetContent({
  className,
  children,
  onOpenAutoFocus,
  onCloseAutoFocus,
  ...props
}: ComponentProps<typeof DialogPrimitive.Content>) {
  // Radix's own focus restore loses the trigger under StrictMode's double mount, so remember
  // what had focus when the sheet opened and return focus there on close.
  const returnFocusRef = useRef<HTMLElement | null>(null);

  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50" />
      <DialogPrimitive.Content
        data-slot="sheet-content"
        onOpenAutoFocus={(event) => {
          const active = document.activeElement;
          const container = event.currentTarget as Node | null;
          if (
            active instanceof HTMLElement &&
            active !== document.body &&
            !container?.contains(active)
          ) {
            returnFocusRef.current = active;
          }
          onOpenAutoFocus?.(event);
        }}
        onCloseAutoFocus={(event) => {
          onCloseAutoFocus?.(event);
          const target = returnFocusRef.current;
          returnFocusRef.current = null;
          if (event.defaultPrevented || !target?.isConnected) return;
          event.preventDefault();
          target.focus();
        }}
        className={cn(
          'fixed z-50 flex flex-col gap-4 overflow-y-auto bg-background p-5 shadow-lg outline-none',
          'inset-x-0 bottom-0 max-h-[90dvh] rounded-t-xl border-t',
          'md:inset-y-0 md:right-0 md:left-auto md:h-full md:max-h-none md:w-[28rem] md:rounded-none md:border-t-0 md:border-l',
          className,
        )}
        {...props}
      >
        {children}
        <DialogPrimitive.Close
          className="absolute top-4 right-4 rounded-sm opacity-70 transition-opacity hover:opacity-100 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
          aria-label="Close"
        >
          <XIcon className="size-5" />
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}
