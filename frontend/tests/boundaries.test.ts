import { expect, it } from 'vitest';
import { isWebLink } from '../src/lib/links';
import { renderSize } from '../src/scene/renderSize';

it('limits mobile density and avoids supersampling desktop or software rendering', () => {
  expect(renderSize(360, 340, 3, true, false)).toEqual({ width: 540, height: 510 });
  expect(renderSize(600, 600, 1, false, false)).toEqual({ width: 600, height: 600 });
  expect(renderSize(900, 900, 2, false, true)).toEqual({ width: 600, height: 600 });
});

it('accepts absolute web links without embedded credentials', () => {
  expect(isWebLink('https://example.invalid/project')).toBe(true);
  for (const value of [null, 'javascript:void(0)', '//example.invalid', 'https://user@example.invalid']) {
    expect(isWebLink(value)).toBe(false);
  }
});
