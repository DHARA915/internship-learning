import '@testing-library/jest-dom/vitest';

// jsdom has no ResizeObserver. Radix needs one for tooltips and for a switch or checkbox inside a <form> (every react-hook-form dialog).
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
