import { describe, expect, it } from 'vitest';

import {
  appendOmittedImageNote,
  classifyToolAttachmentPresentation,
  extractToolResultRenderParts,
  resolveToolResultContentForHistory,
  stripLegacyInlineImageToolResults,
} from './tool-result-attachments';

describe('extractToolResultRenderParts', () => {
  it('extracts MCP image content blocks without leaking base64 into text (#293)', () => {
    const result = extractToolResultRenderParts([
      { type: 'text', text: 'screenshot captured' },
      { type: 'image', data: 'aGVsbG8=', mimeType: 'image/png' },
    ]);

    expect(result.text).toBe('screenshot captured');
    expect(result.attachments).toEqual([
      {
        kind: 'image',
        mimeType: 'image/png',
        source: { kind: 'base64', data: 'aGVsbG8=' },
      },
    ]);
  });

  it('extracts Anthropic base64 image source blocks', () => {
    const result = extractToolResultRenderParts([
      {
        type: 'image',
        source: { type: 'base64', media_type: 'image/jpeg', data: 'ZmFrZQ==' },
      },
    ]);

    expect(result.text).toBe('');
    expect(result.attachments).toEqual([
      {
        kind: 'image',
        mimeType: 'image/jpeg',
        source: { kind: 'base64', data: 'ZmFrZQ==' },
      },
    ]);
  });

  it('extracts data-URL payloads and prefers the embedded mime type', () => {
    const result = extractToolResultRenderParts([
      { type: 'image', data: 'data:image/webp;base64,Zm9v' },
    ]);

    expect(result.attachments).toEqual([
      {
        kind: 'image',
        mimeType: 'image/webp',
        source: { kind: 'base64', data: 'Zm9v' },
      },
    ]);
  });

  it('maps file-path image refs to externalPath sources (allow-list enforced at save layer)', () => {
    const result = extractToolResultRenderParts([
      { type: 'image', file: { path: '/Users/x/.hamuna/generated/shot.png', mimeType: 'image/png' } },
    ]);

    expect(result.attachments).toEqual([
      {
        kind: 'image',
        mimeType: 'image/png',
        source: { kind: 'externalPath', sourcePath: '/Users/x/.hamuna/generated/shot.png' },
      },
    ]);
  });

  it('maps remote urls to url sources (SSRF guard enforced at save layer)', () => {
    const result = extractToolResultRenderParts([
      { type: 'image', url: 'https://example.com/img.png' },
    ]);

    expect(result.attachments).toEqual([
      {
        kind: 'image',
        mimeType: 'image/png',
        source: { kind: 'url', url: 'https://example.com/img.png' },
      },
    ]);
  });

  it('redacts unknown base64-like fields when falling back to JSON text', () => {
    const payload = 'a'.repeat(300);
    const result = extractToolResultRenderParts({ type: 'unknown', data: payload });

    expect(result.attachments).toEqual([]);
    expect(result.text).toContain('[300 bytes omitted]');
    expect(result.text).not.toContain(payload);
  });

  it('passes string content through untouched', () => {
    const result = extractToolResultRenderParts('plain result');
    expect(result).toEqual({ text: 'plain result', attachments: [] });
  });

  it('extracts a bare data-URL image STRING so base64 never reaches text (finding 2)', () => {
    const result = extractToolResultRenderParts('data:image/png;base64,aGVsbG8=');
    expect(result.text).toBe('');
    expect(result.attachments).toEqual([
      { kind: 'image', mimeType: 'image/png', source: { kind: 'base64', data: 'aGVsbG8=' } },
    ]);
  });

  it('extracts a data-URL image carried inside a text block (finding 2)', () => {
    const result = extractToolResultRenderParts([
      { type: 'text', text: '  data:image/jpeg;base64,ZmFrZQ==  ' },
    ]);
    expect(result.text).toBe('');
    expect(result.attachments).toEqual([
      { kind: 'image', mimeType: 'image/jpeg', source: { kind: 'base64', data: 'ZmFrZQ==' } },
    ]);
  });

  it('does NOT treat a non-image data URL or prose-with-url as an image', () => {
    const pdf = extractToolResultRenderParts('data:application/pdf;base64,JVBER');
    expect(pdf.attachments).toEqual([]);
    expect(pdf.text).toBe('data:application/pdf;base64,JVBER');
    const prose = extractToolResultRenderParts('see data:image/png;base64,xx inline');
    expect(prose.attachments).toEqual([]); // not a standalone data URL
    expect(prose.text).toContain('see data:image/png');
  });

  it('handles null/undefined content', () => {
    expect(extractToolResultRenderParts(null)).toEqual({ text: '', attachments: [] });
    expect(extractToolResultRenderParts(undefined)).toEqual({ text: '', attachments: [] });
  });
});

describe('classifyToolAttachmentPresentation (#293 artifact/process split)', () => {
  it('classifies playwright / computer-use screenshots as process media', () => {
    expect(classifyToolAttachmentPresentation('mcp__playwright__browser_take_screenshot')).toBe('process');
    expect(classifyToolAttachmentPresentation('mcp__computer-use__screenshot')).toBe('process');
    expect(classifyToolAttachmentPresentation('mcp__cuse__click')).toBe('process');
    // generic screenshot-named tools err toward process (flood prevention)
    expect(classifyToolAttachmentPresentation('mcp__my-browser__take_screenshot')).toBe('process');
  });

  it('classifies generator tools (and unknown/missing names) as artifact', () => {
    expect(classifyToolAttachmentPresentation('mcp__gemini-image__generate_image')).toBe('artifact');
    expect(classifyToolAttachmentPresentation('mcp__edge-tts__synthesize')).toBe('artifact');
    expect(classifyToolAttachmentPresentation('some_random_tool')).toBe('artifact');
    expect(classifyToolAttachmentPresentation(undefined)).toBe('artifact');
    expect(classifyToolAttachmentPresentation(null)).toBe('artifact');
  });
});

describe('appendOmittedImageNote', () => {
  it('appends a count note when images were dropped', () => {
    expect(appendOmittedImageNote('done', 2)).toBe('done\n[2 image attachment(s) omitted]');
    expect(appendOmittedImageNote('', 1)).toBe('[1 image attachment(s) omitted]');
  });
  it('is a no-op when no images were dropped', () => {
    expect(appendOmittedImageNote('done', 0)).toBe('done');
    expect(appendOmittedImageNote('done', -1)).toBe('done');
  });
});

describe('resolveToolResultContentForHistory', () => {
  it('keeps Read-on-image base64 out of tool.result (image lives in attachments)', () => {
    const payload = {
      type: 'image',
      file: { base64: 'aGVsbG8=', type: 'image/png', originalSize: 5 },
    };
    const contentParts = extractToolResultRenderParts([
      { type: 'text', text: 'Read image' },
      { type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'aGVsbG8=' } },
    ]);
    const resolved = resolveToolResultContentForHistory(payload, contentParts);
    expect(resolved.content).toBe('Read image');
    expect(resolved.content).not.toContain('aGVsbG8=');
    expect(resolved.parts.attachments).toHaveLength(1);
    expect(resolved.parts.attachments[0].source).toEqual({ kind: 'base64', data: 'aGVsbG8=' });
  });

  it('falls back to the payload attachments when content blocks carried no image', () => {
    const payload = { type: 'image', file: { base64: 'aGVsbG8=', type: 'image/png' } };
    const resolved = resolveToolResultContentForHistory(payload, { text: '', attachments: [] });
    expect(resolved.content).toBe('');
    expect(resolved.parts.attachments).toHaveLength(1);
  });

  it('keeps structured tool_use_result JSON for Bash / Read-text / WebSearch (unwrapSdkResult contract)', () => {
    const bash = { stdout: 'hi', stderr: '', interrupted: false };
    const r1 = resolveToolResultContentForHistory(bash, { text: 'hi', attachments: [] });
    expect(r1.content).toBe(JSON.stringify(bash));

    const readText = { type: 'text', file: { content: 'file body', filePath: '/a.ts' } };
    const r2 = resolveToolResultContentForHistory(readText, { text: 'file body', attachments: [] });
    expect(r2.content).toBe(JSON.stringify(readText));
  });

  it('uses content-block text for non-object payloads', () => {
    const parts = { text: 'plain result', attachments: [] };
    expect(resolveToolResultContentForHistory(undefined, parts)).toEqual({ content: 'plain result', parts });
    expect(resolveToolResultContentForHistory('raw', parts).content).toBe('plain result');
  });
});

describe('stripLegacyInlineImageToolResults', () => {
  function jsonlLine(result: string): string {
    const content = JSON.stringify([{
      type: 'tool_use',
      tool: { id: 't1', name: 'Read', result, attachments: [{ kind: 'image' }] },
    }]);
    return JSON.stringify({ id: 'a1', role: 'assistant', content });
  }

  it('empties a legacy Read-on-image base64 tool.result without touching other fields', () => {
    const base64 = 'A'.repeat(64);
    const legacyResult = JSON.stringify({
      type: 'image',
      file: { base64, type: 'image/png', originalSize: 48 },
    });
    const line = jsonlLine(legacyResult);

    const stripped = stripLegacyInlineImageToolResults(Buffer.from(line, 'utf8')).toString('utf8');
    expect(stripped).not.toContain(base64);
    const parsed = JSON.parse(stripped);
    const blocks = JSON.parse(parsed.content);
    expect(blocks[0].tool.result).toBe('');
    expect(blocks[0].tool.attachments).toEqual([{ kind: 'image' }]);
    expect(parsed.id).toBe('a1');
  });

  it('leaves text tool results and non-matching lines untouched', () => {
    const textLine = Buffer.from(jsonlLine(JSON.stringify({ stdout: 'hi "quoted" \\ path' })), 'utf8');
    expect(stripLegacyInlineImageToolResults(textLine)).toBe(textLine);
    const plain = Buffer.from(JSON.stringify({ id: 'u1', role: 'user', content: 'hello' }), 'utf8');
    expect(stripLegacyInlineImageToolResults(plain)).toBe(plain);
  });
});
