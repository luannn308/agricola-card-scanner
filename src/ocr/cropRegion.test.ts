import { describe, expect, it } from 'vitest';
import { computeCoverCropRegion } from './ocrClient';

describe('computeCoverCropRegion', () => {
  it('maps centered viewfinder accurately on a portrait 1080x1920 video stream', () => {
    const videoRect = { left: 0, top: 0, width: 390, height: 844 };
    const viewfinderRect = { left: 20, top: 86, width: 350, height: 566 };

    const crop = computeCoverCropRegion(videoRect, viewfinderRect, 1080, 1920);
    // Symmetric horizontal margins because 1080x1920 is slightly wider than 390x844
    expect(crop.x).toBeGreaterThan(100);
    expect(crop.x + crop.width).toBeLessThan(980);
    expect(Math.abs(crop.x - (1080 - (crop.x + crop.width)))).toBeLessThanOrEqual(2);
    // Vertical spans exact proportional fraction of 1920
    expect(crop.y).toBe(Math.round((86 / 844) * 1920));
    expect(crop.height).toBeCloseTo((566 / 844) * 1920, -1);
  });

  it('maps centered viewfinder accurately when camera returns landscape 1920x1080 inside portrait shell', () => {
    const videoRect = { left: 0, top: 0, width: 390, height: 844 };
    const viewfinderRect = { left: 20, top: 86, width: 350, height: 566 };

    const crop = computeCoverCropRegion(videoRect, viewfinderRect, 1920, 1080);
    // Horizontal crop stays centered around 960
    const centerX = crop.x + crop.width / 2;
    expect(Math.abs(centerX - 960)).toBeLessThanOrEqual(2);
    expect(crop.width).toBeGreaterThan(400);
    expect(crop.width).toBeLessThan(500);
  });
});
