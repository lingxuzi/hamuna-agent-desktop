/**
 * CodeBlock - Syntax highlighted code block with copy button
 * Supports all major programming languages via react-syntax-highlighter
 */

import { Check, Copy } from 'lucide-react';
import { memo, useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import SyntaxHighlighter from './prismHighlighter';
import { useResolvedTheme } from '@/theme';

interface CodeBlockProps {
    children: string;
    language?: string;
    className?: string;
    /**
     * Streaming tail only: hold the Prism tokenization until the text stops
     * changing for a beat. While a long fenced block is still being typed, a
     * per-frame re-highlight re-tokenizes the whole growing block each tick
     * (O(n²) CPU across one response), so the plain-text pre renders live
     * instead and the highlighted version swaps in once the block settles.
     */
    deferHighlight?: boolean;
}

const HIGHLIGHT_SETTLE_MS = 150;

// React-markdown recreates a new children string for each reveal tick during
// streaming. With Prism's tokenizer, that's hundreds of ms of CPU per tick on
// any visible 500-line block. Skip the rerender when the highlighted text and
// language/className are unchanged. Default shallow comparator is sufficient
// (children/language/className are the only props).
const CodeBlock = memo(function CodeBlock({ children, language, className, deferHighlight = false }: CodeBlockProps) {
    const { t } = useTranslation('app');
    const customTheme = useResolvedTheme().adapters.prism;
    const [copied, setCopied] = useState(false);
    const normalizedChildren = children.trim();

    // During streaming the tail block's text changes every reveal tick. Wait for
    // the text to hold still before paying for Prism; the plain pre below keeps
    // the code readable in the meantime.
    const [settledText, setSettledText] = useState<string | null>(null);
    useEffect(() => {
        if (!deferHighlight) return;
        const timer = setTimeout(() => setSettledText(normalizedChildren), HIGHLIGHT_SETTLE_MS);
        return () => clearTimeout(timer);
    }, [deferHighlight, normalizedChildren]);
    const showHighlighted = !deferHighlight || settledText === normalizedChildren;

    // Extract language from className if not provided directly
    const extractedLanguage = language || className?.replace(/language-/, '') || 'text';
    const showLineNumbers = normalizedChildren.split('\n').length > 5;
    const lineNumberStyle = {
        minWidth: '2.5em',
        paddingRight: '1em',
        color: 'var(--code-line-number)',
        userSelect: 'none' as const,
    };

    const handleCopy = useCallback(async () => {
        try {
            await navigator.clipboard.writeText(children);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch (err) {
            console.error('Failed to copy:', err);
        }
    }, [children]);

    return (
        <div className="group relative my-3 w-full overflow-hidden rounded-lg">
            {/* Header with language label and copy button */}
            <div className="flex items-center justify-between bg-[var(--code-header-bg)] px-4 py-2 text-xs">
                <span className="font-mono text-[var(--code-line-number)] uppercase tracking-wide">
                    {extractedLanguage}
                </span>
                <button
                    type="button"
                    onClick={handleCopy}
                    className="flex items-center gap-1.5 rounded px-2 py-1 text-[var(--code-line-number)] transition-colors hover:bg-[var(--paper-inset)] hover:text-[var(--ink)]"
                    title={copied ? t('markdown.copied') : t('markdown.copyCode')}
                >
                    {copied ? (
                        <>
                            <Check className="size-3.5" />
                            <span>{t('markdown.copied')}</span>
                        </>
                    ) : (
                        <>
                            <Copy className="size-3.5" />
                            <span>{t('markdown.copy')}</span>
                        </>
                    )}
                </button>
            </div>

            {/* Code content with syntax highlighting */}
            {showHighlighted ? (
                <SyntaxHighlighter
                    language={extractedLanguage}
                    style={customTheme}
                    customStyle={{
                        margin: 0,
                        borderTopLeftRadius: 0,
                        borderTopRightRadius: 0,
                    }}
                    showLineNumbers={showLineNumbers}
                    lineNumberStyle={lineNumberStyle}
                    wrapLongLines={false}
                >
                    {normalizedChildren}
                </SyntaxHighlighter>
            ) : (
                // Same box geometry as the highlighted pre (padding/font/line
                // height + reserved gutter when line numbers will appear) so the
                // swap to Prism does not shift the code horizontally.
                <pre
                    className="m-0 overflow-auto"
                    style={{
                        color: 'var(--code-text)',
                        background: 'var(--code-bg)',
                        padding: '1rem',
                        paddingLeft: showLineNumbers ? 'calc(2.5em + 2rem)' : '1rem',
                        fontSize: 'var(--text-sm)',
                        lineHeight: 1.6,
                        fontFamily: 'var(--font-code)',
                        borderBottomLeftRadius: '0.5rem',
                        borderBottomRightRadius: '0.5rem',
                    }}
                >
                    <code>{normalizedChildren}</code>
                </pre>
            )}
        </div>
    );
});

export default CodeBlock;
