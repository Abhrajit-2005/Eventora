import {
    useEffect,
    useId,
    useRef,
    type ReactNode,
} from 'react';

import { X } from 'lucide-react';

interface DialogProps {
    title: string;
    description?: string;
    children: ReactNode;
    onClose: () => void;
    isPending?: boolean;
}

export function Dialog({
    title,
    description,
    children,
    onClose,
    isPending = false,
}: DialogProps) {
    const dialogRef = useRef<HTMLDialogElement>(null);

    const titleId = useId();
    const descriptionId = useId();

    useEffect(() => {
        const dialog = dialogRef.current;

        if (!dialog) {
            return;
        }

        const previousFocus =
            document.activeElement instanceof HTMLElement
                ? document.activeElement
                : null;

        if (!dialog.open) {
            dialog.showModal();
        }

        return () => {
            if (dialog.open) {
                dialog.close();
            }

            if (previousFocus?.isConnected) {
                previousFocus.focus();
            }
        };
    }, []);

    return (
        <dialog
            ref={dialogRef}
            aria-labelledby={titleId}
            aria-describedby={
                description ? descriptionId : undefined
            }
            onCancel={(event) => {
                event.preventDefault();

                if (!isPending) {
                    onClose();
                }
            }}
            className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-0 text-heading shadow-2xl backdrop:bg-slate-950/60 backdrop:backdrop-blur-sm"
        >

            <div className="flex items-start justify-between gap-4 border-b border-slate-200 p-6">

                <div>

                    <h2
                        id={titleId}
                        className="text-xl font-bold tracking-tight"
                    >
                        {title}
                    </h2>

                    {description && (
                        <p
                            id={descriptionId}
                            className="mt-1 text-sm text-muted"
                        >
                            {description}
                        </p>
                    )}

                </div>

                <button
                    type="button"
                    onClick={onClose}
                    disabled={isPending}
                    aria-label="Close dialog"
                    className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 disabled:opacity-50"
                >
                    <X size={21} aria-hidden="true" />
                </button>

            </div>

            <div className="p-6">
                {children}
            </div>

        </dialog>
    );
}