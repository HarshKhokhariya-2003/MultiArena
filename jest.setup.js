/* eslint-env jest */
/* Lightweight Reanimated mock: no native worklet runtime needed in unit tests. */
jest.mock('react-native-reanimated', () => {
  const RN = require('react-native');
  const passthrough = v => v;
  // Chainable stand-in for layout animation builders, e.g. FadeInDown.delay(70).duration(300).
  const builder = new Proxy(function () {}, { get: () => builder, apply: () => builder });
  return {
    __esModule: true,
    default: { View: RN.View, Text: RN.Text, createAnimatedComponent: c => c },
    useSharedValue: v => ({ value: v }),
    useAnimatedStyle: fn => fn(),
    getUseOfValueInStyleWarning: () => null,
    useReducedMotion: () => false,
    interpolateColor: (_p, _in, out) => out[0],
    withTiming: passthrough,
    withSpring: passthrough,
    withDelay: (_d, v) => v,
    withRepeat: passthrough,
    cancelAnimation: () => {},
    withSequence: (...a) => a[a.length - 1],
    Easing: new Proxy({}, { get: () => () => () => 0 }),
    createAnimatedComponent: c => c,
    FadeIn: builder, FadeOut: builder, FadeInDown: builder, FadeInRight: builder, ZoomIn: builder,
  };
});

/* In-memory AsyncStorage so persistence can be tested, including "restart" via rehydrate. */
jest.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map();
  const api = {
    getItem: jest.fn(async k => (store.has(k) ? store.get(k) : null)),
    setItem: jest.fn(async (k, v) => { store.set(k, v); }),
    removeItem: jest.fn(async k => { store.delete(k); }),
    clear: jest.fn(async () => { store.clear(); }),
    __store: store,
  };
  return { __esModule: true, default: api };
});

/* Skia needs the native module; unit tests only exercise pure engine logic, so a stub keeps imports loadable. */
jest.mock('@shopify/react-native-skia', () => {
  const noop = () => undefined;
  const paint = () => ({ setAntiAlias: noop, setColor: noop, setStyle: noop, setStrokeWidth: noop, setAlphaf: noop, setShader: noop });
  return {
    __esModule: true,
    Skia: { Paint: paint, Color: c => c, XYWHRect: (x, y, w, h) => ({ x, y, width: w, height: h }), RRectXY: r => r, Shader: { MakeLinearGradient: noop }, Surface: { MakeOffscreen: () => null }, FontMgr: { System: noop }, Font: noop },
    PaintStyle: { Fill: 0, Stroke: 1 },
    TileMode: { Clamp: 0 },
    matchFont: noop,
    createPicture: noop,
    Canvas: 'Canvas',
    Picture: 'Picture',
  };
});

// Native audio is replaced by a silent stand-in: decoding resolves to a fake buffer and voices do nothing.
jest.mock('react-native-audio-api', () => {
  class FakeSource { constructor() { this.playbackRate = { value: 1 }; this.buffer = null; this.onEnded = null; } connect() {} start() { if (this.onEnded) setTimeout(this.onEnded, 0); } }
  class FakeGain { constructor() { this.gain = { value: 1 }; } connect() {} }
  class AudioContext {
    constructor() { this.destination = {}; }
    decodeAudioData() { return Promise.resolve({ duration: 0.1 }); }
    createBufferSource() { return new FakeSource(); }
    createGain() { return new FakeGain(); }
    suspend() { return Promise.resolve(); }
    resume() { return Promise.resolve(); }
    close() { return Promise.resolve(); }
  }
  return { AudioContext };
});
