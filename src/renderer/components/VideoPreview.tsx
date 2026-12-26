import { X } from 'lucide-react';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

import { useCloseLayer } from '@/hooks/useCloseLayer';
import OverlayBackdrop from '@/components/OverlayBackdrop';

interface VideoPreviewProps {
    src: string;
    name: string;
    onClose: () => void;
}

export default function VideoPreview({ src, name, onClose }: VideoPreviewProps) {
    const { t } = useTranslation('app');

    // Cmd+W dismissal: z-[200] matches the component's CSS z-index
    useCloseLayer(() => { onClose(); return true; }, 200);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [onClose]);

    useEffect(() => {
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = '';
        };
    }, []);

    return createPortal(
        <OverlayBackdrop onClose={onClose} className="z-[200]" variant="dark">
            <div className="absolute top-0 left-0 right-0 flex items-center justify-between px-6 py-4">
                <span className="text-sm font-medium text-white/90 truncate max-w-[70%]">{name}</span>
                <button
                    type="button"
                    onClick={onClose}
                    className="rounded-lg p-2 text-white/80 hover:bg-white/10 hover:text-white transition-colors"
                    title={t('imagePreview.closeEsc')}
                >
                    <X className="h-5 w-5" />
                </button>
            </div>
            <video
                src={src}
                controls
                autoPlay
                className="max-h-[80vh] max-w-[90vw] rounded-lg shadow-2xl bg-black"
            />
        </OverlayBackdrop>,
        document.body
    );
}
