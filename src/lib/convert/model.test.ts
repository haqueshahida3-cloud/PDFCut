import { describe, expect, it } from 'vitest';
import { bodySizeOf, buildModel, buildPageModel, detectListMarker, groupLines, type RawItem } from './model';

/** Builds positioned text items for a line at a given baseline, one item per word. */
function line(text: string, y: number, options: { x?: number; size?: number } = {}): RawItem[] {
  const size = options.size ?? 10;
  let x = options.x ?? 50;
  return text.split(' ').map((word) => {
    const item = { text: word, x, y, w: word.length * size * 0.5, h: size };
    x += word.length * size * 0.5 + size * 0.25;
    return item;
  });
}

describe('groupLines', () => {
  it('groups items sharing a baseline and ignores empty text', () => {
    const items = [...line('Hello world', 700), ...line('Next line', 680), { text: '  ', x: 0, y: 700, w: 0, h: 10 }];
    const lines = groupLines(items);
    expect(lines.map((l) => l.text)).toEqual(['Hello world', 'Next line']);
    expect(lines[0].size).toBeCloseTo(10);
  });

  it('splits wide gaps into cells but keeps normal word spacing intact', () => {
    const items: RawItem[] = [
      { text: 'Name', x: 50, y: 700, w: 30, h: 10 },
      { text: 'Amount', x: 250, y: 700, w: 40, h: 10 },
      { text: 'Total', x: 450, y: 700, w: 30, h: 10 },
    ];
    const [line0] = groupLines(items);
    expect(line0.cells).toEqual(['Name', 'Amount', 'Total']);
    expect(line0.text).toBe('Name Amount Total');
  });
});

describe('list and heading detection', () => {
  it('recognises bullets and numbers', () => {
    expect(detectListMarker('• first point')).toEqual({ ordered: false, body: 'first point' });
    expect(detectListMarker('- dashed')).toEqual({ ordered: false, body: 'dashed' });
    expect(detectListMarker('12. twelfth')).toEqual({ ordered: true, body: 'twelfth' });
    expect(detectListMarker('plain sentence')).toBeNull();
  });

  it('uses the most common size as the body size', () => {
    const items = [...line('body text here', 700), ...line('more body', 680), ...line('TITLE', 740, { size: 22 })];
    expect(bodySizeOf(groupLines(items))).toBe(10);
  });

  it('promotes big, short lines to headings and keeps prose in paragraphs', () => {
    const page = buildPageModel({
      width: 595,
      height: 842,
      items: [
        ...line('Quarterly Report', 780, { size: 24 }),
        ...line('Prepared by the finance team', 700),
        ...line('for the board meeting', 686),
      ],
    });
    expect(page.blocks[0]).toEqual({ kind: 'heading', level: 1, text: 'Quarterly Report' });
    expect(page.blocks[1]).toEqual({ kind: 'paragraph', text: 'Prepared by the finance team for the board meeting' });
  });
});

describe('tables and paragraphs', () => {
  it('turns consecutive cell rows into a table and pads short rows', () => {
    const row = (cells: string[], y: number): RawItem[] => {
      const items: RawItem[] = [];
      cells.forEach((cell, index) => items.push({ text: cell, x: 50 + index * 160, y, w: cell.length * 5, h: 10 }));
      return items;
    };
    const page = buildPageModel({
      width: 595,
      height: 842,
      items: [...row(['Item', 'Qty', 'Price'], 700), ...row(['Paper', '2'], 680), ...row(['Ink', '5', '9.50'], 660)],
    });
    expect(page.blocks).toHaveLength(1);
    const table = page.blocks[0];
    expect(table.kind).toBe('table');
    if (table.kind === 'table') {
      expect(table.rows).toEqual([
        ['Item', 'Qty', 'Price'],
        ['Paper', '2', ''],
        ['Ink', '5', '9.50'],
      ]);
    }
  });

  it('joins hyphenated line breaks without leaving a stray hyphen', () => {
    const page = buildPageModel({
      width: 595,
      height: 842,
      items: [...line('The docu-', 700), ...line('ment is ready', 686)],
    });
    expect(page.blocks[0]).toEqual({ kind: 'paragraph', text: 'The document is ready' });
  });

  it('keeps separate paragraphs when the vertical gap is large', () => {
    const page = buildPageModel({
      width: 595,
      height: 842,
      items: [...line('First paragraph.', 700), ...line('Second paragraph.', 620)],
    });
    expect(page.blocks).toHaveLength(2);
  });

  it('merges consecutive list items into one list block', () => {
    const page = buildPageModel({
      width: 595,
      height: 842,
      items: [...line('• one', 700), ...line('• two', 686), ...line('• three', 672)],
    });
    expect(page.blocks).toEqual([{ kind: 'list', ordered: false, items: ['one', 'two', 'three'] }]);
  });
});

describe('buildModel', () => {
  it('derives the title from the first heading and keeps every page', () => {
    const model = buildModel(
      [
        {
          width: 595,
          height: 842,
          items: [...line('Invoice 4021', 790, { size: 22 }), ...line('Payment due in 30 days', 700), ...line('Thank you for your business', 686)],
        },
        { width: 595, height: 842, items: line('Thank you again', 780) },
      ],
      'fallback',
    );
    expect(model.title).toBe('Invoice 4021');
    expect(model.pages).toHaveLength(2);
  });

  it('keeps a page whose only line is large as a paragraph (no body size to compare against)', () => {
    const model = buildModel([{ width: 595, height: 842, items: line('Just a title page', 780, { size: 24 }) }], 'fallback');
    expect(model.pages[0].blocks).toEqual([{ kind: 'paragraph', text: 'Just a title page' }]);
    expect(model.title).toBe('fallback');
  });

  it('falls back to the provided title for pages without headings', () => {
    const model = buildModel([{ width: 595, height: 842, items: line('plain body text', 700) }], 'receipt.pdf');
    expect(model.title).toBe('receipt.pdf');
  });
});
