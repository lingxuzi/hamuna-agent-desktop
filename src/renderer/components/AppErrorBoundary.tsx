/**
 * Global React Error Boundary — catches unhandled render errors
 * and shows a recovery UI instead of a white screen.
 *
 * Must be a class component (React limitation for error boundaries).
 * Placed in main.tsx outside all providers to catch everything.
 *
 * IMPORTANT: Uses hardcoded fallback colors (not CSS variables) to ensure
 * the error UI is always visible, even when CSS hasn't loaded or vars are
 * missing. CSS vars are used as primary with hardcoded fallbacks.
 */

import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { i18n } from '@/i18n';
import { isChunkLoadError, recoverFromChunkLoadError } from '@/utils/chunkLoadRecovery';

interface Props {
    children: ReactNode;
}

interface State {
    hasError: boolean;
    error: Error | null;
    reloading: boolean;
}

export default class AppErrorBoundary extends Component<Props, State> {
    constructor(props: Props) {
        super(props);
        this.state = { hasError: false, error: null, reloading: false };
    }

    static getDerivedStateFromError(error: Error): State {
        return { hasError: true, error, reloading: false };
    }

    componentDidCatch(error: Error, info: ErrorInfo) {
        // frontendLogger captures console.error → unified log
        console.error('[AppErrorBoundary] Unhandled React error:', error, info.componentStack);
        // A rejected dynamic import (lazy route / chunk) is a transient module
        // load failure (dev: Vite mid-rebuild; packaged: stale chunk after update).
        // Reloading fetches the current module graph instead of stranding the
        // user on the error page. Guarded so a truly broken bundle doesn't loop.
        if (isChunkLoadError(error) && recoverFromChunkLoadError()) {
            this.setState({ reloading: true });
        }
    }

    handleReload = () => {
        window.location.reload();
    };

    render() {
        if (!this.state.hasError) {
            return this.props.children;
        }

        const t = i18n.getFixedT(null, 'app');
        if (this.state.reloading) {
            return (
                <div style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh',
                    backgroundColor: 'var(--paper, #fafafa)', color: 'var(--ink-muted, #666)', fontSize: 14,
                }}>
                    {t('errorBoundary.reloading')}
                </div>
            );
        }
        // Hardcoded fallback colors ensure visibility even without CSS variables
        return (
            <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                height: '100vh',
                backgroundColor: 'var(--paper, #fafafa)',
                color: 'var(--ink, #1a1a1a)',
                fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", "Microsoft YaHei UI", sans-serif',
            }}>
                <div style={{
                    maxWidth: 420,
                    padding: 32,
                    borderRadius: 12,
                    backgroundColor: 'var(--paper-inset, #f0f0f0)',
                    textAlign: 'center',
                }}>
                    <h2 style={{ margin: '0 0 12px', fontSize: 18, fontWeight: 600 }}>
                        {t('errorBoundary.title')}
                    </h2>
                    <p style={{
                        margin: '0 0 20px',
                        fontSize: 14,
                        color: 'var(--ink-muted, #666)',
                        lineHeight: 1.5,
                    }}>
                        {this.state.error?.message || t('errorBoundary.unknown')}
                    </p>
                    <button
                        onClick={this.handleReload}
                        style={{
                            padding: '8px 24px',
                            fontSize: 14,
                            fontWeight: 500,
                            color: '#fff',
                            backgroundColor: 'var(--accent, #2563eb)',
                            border: 'none',
                            borderRadius: 8,
                            cursor: 'pointer',
                        }}
                    >
                        {t('errorBoundary.reload')}
                    </button>
                </div>
            </div>
        );
    }
}
