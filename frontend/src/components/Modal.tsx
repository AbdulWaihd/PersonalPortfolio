import { useLayoutEffect, useRef, type ReactNode } from 'react';

interface ModalProps {
  label?: string;
  labelledBy?: string;
  onClose: () => void;
  className: string;
  children: ReactNode;
}

// showModal makes the background inert and returns focus to the opener on close.
export function Modal({ label, labelledBy, onClose, className, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      aria-labelledby={labelledBy}
      className={`m-0 h-dvh max-h-none w-full max-w-none border-0 text-inherit backdrop:bg-transparent ${className}`}
      onCancel={event => { event.preventDefault(); onClose(); }}
      onKeyDown={event => {
        if (event.key === 'Escape') {
          event.preventDefault();
          onClose();
        }
      }}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}
    >
      {children}
    </dialog>
  );
}
