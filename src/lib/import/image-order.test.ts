import { describe, expect, it } from 'vitest';
import { moveItem, removeItem, sortByName } from './image-order';

const item = (name: string) => ({ name });

describe('Images → PDF ordering', () => {
  it('moves an image up and down without losing the others', () => {
    const input = [item('a.png'), item('b.png'), item('c.png')];
    expect(moveItem(input, 2, -1).map((f) => f.name)).toEqual(['a.png', 'c.png', 'b.png']);
    expect(moveItem(input, 0, 1).map((f) => f.name)).toEqual(['b.png', 'a.png', 'c.png']);
  });

  it('ignores moves past either end', () => {
    const input = [item('a.png'), item('b.png')];
    expect(moveItem(input, 0, -1)).toBe(input);
    expect(moveItem(input, 1, 1)).toBe(input);
  });

  it('removes only the requested image', () => {
    const input = [item('a.png'), item('b.png'), item('c.png')];
    expect(removeItem(input, 1).map((f) => f.name)).toEqual(['a.png', 'c.png']);
    expect(input.map((f) => f.name)).toEqual(['a.png', 'b.png', 'c.png']);
  });

  it('sorts by natural file-name order', () => {
    const input = [item('page10.png'), item('Page2.png'), item('page1.png')];
    expect(sortByName(input).map((f) => f.name)).toEqual(['page1.png', 'Page2.png', 'page10.png']);
  });
});
