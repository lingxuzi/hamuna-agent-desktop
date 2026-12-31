import { describe, expect, it } from 'vitest';

import { splitStreamingMarkdownBlocks } from './streamingMarkdownBlocks';

describe('splitStreamingMarkdownBlocks', () => {
  it('freezes everything above the last top-level blank line', () => {
    const content = '# Title\n\nFirst paragraph.\n\nSecond paragraph is being typed';
    const { stable, tail } = splitStreamingMarkdownBlocks(content);
    expect(stable).toBe('# Title\n\nFirst paragraph.\n');
    expect(tail).toBe('Second paragraph is being typed');
  });

  it('returns an empty stable prefix when there is no complete block yet', () => {
    expect(splitStreamingMarkdownBlocks('just one line')).toEqual({
      stable: '',
      tail: 'just one line',
    });
    expect(splitStreamingMarkdownBlocks('para one\n\n- item')).toEqual({
      stable: '',
      tail: 'para one\n\n- item',
    });
  });

  it('does not split inside a fenced code block (blank lines included)', () => {
    const content = 'intro\n\n```ts\nconst a = 1;\n\nconst b = 2;\n```\n\nafter';
    const { stable, tail } = splitStreamingMarkdownBlocks(content);
    expect(stable).toBe('intro\n\n```ts\nconst a = 1;\n\nconst b = 2;\n```\n');
    expect(tail).toBe('after');
  });

  it('treats an unclosed fence as part of the tail', () => {
    const content = 'intro\n\n```ts\nconst a = 1;\n\n// still typing';
    const { stable, tail } = splitStreamingMarkdownBlocks(content);
    expect(stable).toBe('intro\n');
    expect(tail).toBe('```ts\nconst a = 1;\n\n// still typing');
  });

  it('does not split inside a $$ math block', () => {
    const content = 'intro\n\n$$\na = 1\n\nb = 2\n$$\n\nafter';
    const { stable, tail } = splitStreamingMarkdownBlocks(content);
    expect(stable).toBe('intro\n\n$$\na = 1\n\nb = 2\n$$\n');
    expect(tail).toBe('after');
  });

  it('keeps a loose list together when the next block starts with a list marker', () => {
    const content = '- a\n- b\n\n- c\n- d\n\nfinal paragraph';
    const { stable, tail } = splitStreamingMarkdownBlocks(content);
    expect(stable).toBe('- a\n- b\n\n- c\n- d\n');
    expect(tail).toBe('final paragraph');
  });

  it('does not split before indented or blockquoted continuation', () => {
    const content = '    code line\n\n    code line 2\n\nreal paragraph';
    const { stable, tail } = splitStreamingMarkdownBlocks(content);
    expect(stable).toBe('    code line\n\n    code line 2\n');
    expect(tail).toBe('real paragraph');
  });

  it('never splits when the blank line is the trailing content', () => {
    const content = 'para one\n\n';
    expect(splitStreamingMarkdownBlocks(content)).toEqual({
      stable: '',
      tail: 'para one\n\n',
    });
  });

  it('ignores fences inside inline text on the same line', () => {
    const content = 'Use ``` inline\n\nnext paragraph';
    const { stable, tail } = splitStreamingMarkdownBlocks(content);
    expect(stable).toBe('Use ``` inline\n');
    expect(tail).toBe('next paragraph');
  });
});
