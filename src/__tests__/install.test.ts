import { describe, expect, it } from 'vitest';
import { classifyInstallMode, isIosUserAgent } from '../services/install';

describe('install prompt detection', () => {
  it('prefers installed mode, then the native prompt, then iOS instructions', () => {
    expect(
      classifyInstallMode({ standalone: true, hasDeferredPrompt: true, ios: true }),
    ).toBe('installed');
    expect(
      classifyInstallMode({ standalone: false, hasDeferredPrompt: true, ios: true }),
    ).toBe('prompt');
    expect(
      classifyInstallMode({ standalone: false, hasDeferredPrompt: false, ios: true }),
    ).toBe('ios');
    expect(
      classifyInstallMode({ standalone: false, hasDeferredPrompt: false, ios: false }),
    ).toBe('manual');
  });

  it('detects iPhone, iPad, and iPadOS devices', () => {
    expect(
      isIosUserAgent(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15',
        'iPhone',
        5,
      ),
    ).toBe(true);
    expect(
      isIosUserAgent(
        'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15',
        'iPad',
        5,
      ),
    ).toBe(true);
    expect(
      isIosUserAgent(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15',
        'MacIntel',
        5,
      ),
    ).toBe(true);
    expect(
      isIosUserAgent(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15',
        'MacIntel',
        0,
      ),
    ).toBe(false);
    expect(
      isIosUserAgent(
        'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36',
        'Linux armv8l',
        5,
      ),
    ).toBe(false);
  });
});
