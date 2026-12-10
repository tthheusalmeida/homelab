import { describe, expect, it } from 'vitest';

import { createHexScene } from './hex-scene-three';

describe('createHexScene', () => {
  it('when WebGL is not available, should do nothing and return a safe disposer', () => {
    const canvas = document.createElement('canvas');

    const dispose = createHexScene(canvas);

    expect(() => dispose()).not.toThrow();
  });
});
