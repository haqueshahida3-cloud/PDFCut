import { beforeEach, describe, expect, it } from 'vitest';
import { backHandlerCount, handleBack, pushBackHandler } from './back';
import { safeFileName } from './output';
import { setPending, takePending, useApp } from '../store/app';

describe('safeFileName', () => {
  it('strips path separators, control characters and leading dots', () => {
    expect(safeFileName('report/2026:final?.pdf')).toBe('report_2026_final_.pdf');
    expect(safeFileName('...hidden.pdf')).toBe('hidden.pdf');
    expect(safeFileName('line\u0000\nbreak.pdf')).toBe('line__break.pdf');
  });

  it('falls back to document.pdf when nothing usable remains', () => {
    expect(safeFileName('')).toBe('document.pdf');
    expect(safeFileName('...')).toBe('document.pdf');
    expect(safeFileName('   ')).toBe('document.pdf');
  });
});

describe('back handler stack', () => {
  beforeEach(() => {
    while (backHandlerCount() > 0 && handleBack()) {
      // drain
    }
  });

  it('runs the most recently registered handler first and stops once one consumes the press', () => {
    const order: string[] = [];
    const removeOuter = pushBackHandler(() => {
      order.push('outer');
      return true;
    });
    const removeInner = pushBackHandler(() => {
      order.push('inner');
      return true;
    });
    expect(backHandlerCount()).toBe(2);
    expect(handleBack()).toBe(true);
    expect(order).toEqual(['inner']);

    removeInner();
    expect(handleBack()).toBe(true);
    expect(order).toEqual(['inner', 'outer']);

    removeOuter();
    expect(backHandlerCount()).toBe(0);
    expect(handleBack()).toBe(false);
  });

  it('falls through when a handler declines the press', () => {
    const removeBase = pushBackHandler(() => true);
    const removePass = pushBackHandler(() => false);
    expect(handleBack()).toBe(true);
    removePass();
    removeBase();
  });
});

describe('pending files queue', () => {
  beforeEach(() => {
    useApp.setState({ pending: [], pendingTool: 'viewer' });
  });

  it('accumulates multiple incoming files for the same tool until taken', () => {
    const a = new File(['%PDF-1.4'], 'first.pdf', { type: 'application/pdf' });
    const b = new File(['%PDF-1.4'], 'second.pdf', { type: 'application/pdf' });
    setPending([a], 'viewer');
    setPending([b], 'viewer');

    expect(takePending('split')).toEqual([]);
    const taken = takePending('viewer');
    expect(taken.map((f) => f.name)).toEqual(['first.pdf', 'second.pdf']);
    expect(takePending('viewer')).toEqual([]);
  });

  it('replaces pending files when targeting a different tool', () => {
    const a = new File(['%PDF-1.4'], 'first.pdf', { type: 'application/pdf' });
    const b = new File(['%PDF-1.4'], 'second.pdf', { type: 'application/pdf' });
    setPending([a], 'viewer');
    setPending([b], 'split');

    expect(takePending('viewer')).toEqual([]);
    expect(takePending('split').map((f) => f.name)).toEqual(['second.pdf']);
  });
});
