import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { computePopupRect, popupStyleText } from '../src/components/picker/picker-panel/position';

const anchorAt = (top: number, height: number) => ({
  left: 100,
  top,
  right: 400,
  bottom: top + height,
  width: 300,
  height,
});

let w = 0;
let h = 0;

beforeEach(() => {
  w = window.innerWidth;
  h = window.innerHeight;
});

afterEach(() => {
  Object.defineProperty(window, 'innerWidth', { value: w, configurable: true });
  Object.defineProperty(window, 'innerHeight', { value: h, configurable: true });
});

const setViewport = (width: number, height: number) => {
  Object.defineProperty(window, 'innerWidth', { value: width, configurable: true });
  Object.defineProperty(window, 'innerHeight', { value: height, configurable: true });
};

describe('computePopupRect', () => {
  it('下方空间充足时贴在锚点下方，宽度对齐锚点', () => {
    setViewport(1024, 768);
    const rect = computePopupRect(anchorAt(100, 40));
    expect(rect.side).toBe('bottom');
    expect(rect.top).toBe(144);
    expect(rect.left).toBe(100);
    expect(rect.width).toBe(300);
    expect(rect.maxHeight).toBe(256);
  });

  it('下方不足且上方更宽时翻到上方', () => {
    setViewport(1024, 400);
    const rect = computePopupRect(anchorAt(300, 40));
    expect(rect.side).toBe('top');
    expect(rect.maxHeight).toBe(256);
    expect(rect.top).toBe(300 - 4 - 256);
  });

  it('两侧都窄时选更宽的一侧，并把最大高度收进可用空间', () => {
    setViewport(1024, 500);
    const rect = computePopupRect(anchorAt(240, 40));
    expect(rect.side).toBe('bottom');
    expect(rect.maxHeight).toBe(500 - 280 - 4 - 8);
    expect(rect.maxHeight).toBeLessThan(256);
  });

  it('水平方向贴右边缘时收敛到视口内', () => {
    setViewport(800, 768);
    const rect = computePopupRect({ left: 700, top: 100, right: 780, bottom: 140, width: 300, height: 40 });
    expect(rect.left).toBe(800 - 300 - 8);
  });

  it('matchWidth 关闭时宽度不超过视口可用宽度', () => {
    setViewport(400, 768);
    const rect = computePopupRect({ left: 10, top: 100, right: 510, bottom: 140, width: 500, height: 40 }, { matchWidth: false });
    expect(rect.width).toBe(400 - 16);
  });

  it('maxHeight 不会低于可用下限 64', () => {
    setViewport(1024, 100);
    const rect = computePopupRect(anchorAt(40, 20), { maxHeight: 200 });
    expect(rect.maxHeight).toBe(64);
  });
});

describe('popupStyleText', () => {
  it('输出 fixed 定位与四个几何值', () => {
    const text = popupStyleText({ left: 10.4, top: 20.6, width: 300, maxHeight: 200, side: 'bottom' });
    expect(text).toBe('position:fixed;left:10px;top:21px;width:300px;max-height:200px');
  });
});
