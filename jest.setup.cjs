// jest.setup.cjs
/**
 * This Jest setup file runs before each test suite.
 * Its purpose is to set up a simulated (mock) environment for JSDOM that is close
 * enough to a real browser and a Phaser environment for the game logic unit tests
 * to run without needing a canvas or the full Phaser library.
 */

// ===================================================================================
// BROWSER API MOCKS
// ===================================================================================

// JSDOM does not include these APIs by default, but some libraries or code need them.
global.TextEncoder = require('util').TextEncoder;
global.TextDecoder = require('util').TextDecoder;

// Mock of the HTML <canvas>. Phaser tries to get a rendering context,
// so we provide a fake object with empty functions to avoid errors.
HTMLCanvasElement.prototype.getContext = () => {
  return {
    fillRect: () => {},
    clearRect: () => {},
    getImageData: () => ({ data: [] }),
    putImageData: () => {},
    createImageData: () => [],
    setTransform: () => {},
    drawImage: () => {},
    save: () => {},
    restore: () => {},
    beginPath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    closePath: () => {},
    stroke: () => {},
    translate: () => {},
    scale: () => {},
    rotate: () => {},
    arc: () => {},
    fill: () => {},
    measureText: () => ({ width: 0 }),
    transform: () => {},
    rect: () => {},
    clip: () => {},
  };
};

// ===================================================================================
// PHASER CLASS MOCKS
// ===================================================================================

/**
 * Base class for all Phaser GameObjects. Provides common methods
 * used by most objects (like setDepth, setScale, etc.).
 * The methods return `this` to allow chaining (fluent API).
 */
class FakeGameObject {
  constructor(scene, x = 0, y = 0) {
    this.scene = scene;
    this.x = x;
    this.y = y;
    this.active = true;
    this.visible = true;
  }
  setDepth() { return this; }
  setScrollFactor() { return this; }
  setOrigin() { return this; }
  setScale() { return this; }
  setPosition(x, y) { this.x = x; this.y = y; return this; }
  destroy() {}
}

/** Mock of a Phaser Container. Inherits from FakeGameObject and adds the ability to have children. */
class Container extends FakeGameObject {
  constructor(scene, x, y, children = []) {
    super(scene, x, y);
    this.list = children;
  }
  add(child) {
    if (Array.isArray(child)) {
        this.list.push(...child);
    } else {
        this.list.push(child);
    }
    return this;
  }
}

/** Mock of a Phaser Sprite. */
class Sprite extends FakeGameObject {
  play() { return this; }
  once() { return this; }
}

/** Mock of a Phaser Text object, with the methods needed for UI tests. */
class Text extends FakeGameObject {
  constructor(scene, x, y, text) {
    super(scene, x, y);
    this.text = text;
  }
  setFill() { return this; }
  setOrigin() { return this; }
  setDepth() { return this; }
  setText(t) { this.text = t; return this; }
}

/** Mock of a Phaser Graphics object. */
class Graphics extends FakeGameObject {
  fillStyle() { return this; }
  fillRoundedRect() { return this; }
  lineStyle() { return this; }
  strokeRoundedRect() { return this; }
  clear() { return this; }
}

/** Mock of a Phaser Shape (like Rectangle or Circle), with event support. */
class Shape extends FakeGameObject {
    constructor(scene, x, y) {
        super(scene, x, y);
        // Simulate the events API so we can call .on() and .emit() in tests.
        const eventHandlers = {};
        this.on = jest.fn((event, callback) => {
            eventHandlers[event] = callback;
        });
        this.emit = (event, ...args) => {
            if (eventHandlers[event]) {
                eventHandlers[event](...args);
            }
        };
    }
    setInteractive() { return this; }
    setFillStyle() { return this; }
}

// ===================================================================================
// MAIN PHASER SCENE MOCK
// ===================================================================================

/**
 * Mock of a Phaser Scene. Provides the 'systems' our code uses,
 * like `add` (to create GameObjects), `tweens` (for animations), and `events`.
 */
class Scene {
  constructor() {
    this.add = {
      existing: jest.fn(),
      sprite: (...args) => new Sprite(this, ...args),
      container: (...args) => new Container(this, ...args),
      graphics: (...args) => new Graphics(this, ...args),
      text: (...args) => new Text(this, ...args),
      rectangle: (...args) => new Shape(this, ...args),
      circle: (...args) => new Shape(this, ...args),
    };
    this.tweens = {
        add: jest.fn(),
        killTweensOf: jest.fn()
    };
    this.events = { on: jest.fn(), once: jest.fn(), off: jest.fn(), emit: jest.fn() };
  }
}

// ===================================================================================
// GLOBAL MOCKS
// ===================================================================================

/** Mock of the global Phaser object. */
global.Phaser = {
  Scene,
  GameObjects: {
    Container,
    Sprite,
    Text,
    Graphics,
    Shape
  }
};

/**
 * localStorage API mock. A `store` object is used to simulate storage.
 * All methods are `jest.fn()` so we can spy on their calls in tests.
 * Note: This mock is not used directly, but through the `localStorageMock.js` module
 * to avoid conflicts with JSDOM's localStorage.
 */
global.localStorage = {
  store: {},
  getItem: jest.fn(function(key) {
    return this.store[key] || null;
  }),
  setItem: jest.fn(function(key, value) {
    this.store[key] = String(value);
  }),
  removeItem: jest.fn(function(key) {
    delete this.store[key];
  }),
  clear: jest.fn(function() {
    this.store = {};
  })
};

/** Mock of the global Capacitor object to simulate running in a native environment. */
global.Capacitor = {
  Plugins: {
    App: { addListener: jest.fn(() => ({ remove: jest.fn() })) },
    Preferences: {
      get: jest.fn().mockResolvedValue({ value: null }),
      set: jest.fn().mockResolvedValue(),
      remove: jest.fn().mockResolvedValue(),
      clear: jest.fn().mockResolvedValue(),
    },
    SafeArea: {
      getSafeAreaInsets: jest.fn().mockResolvedValue({ insets: { top: 0, bottom: 0 } })
    }
  }
};

// ===================================================================================
// GLOBAL CLEANUP
// ===================================================================================

/**
 * Hook that runs after EACH test in ALL suites.
 * It is crucial to guarantee test isolation and avoid state "leaks".
 */
afterEach(() => {
  // Restores all mocks created with jest.spyOn.
  jest.restoreAllMocks();

  // Clears our localStorage mock so one test doesn't affect the next.
  if (global.localStorage && typeof global.localStorage.clear === 'function') {
    global.localStorage.clear();
  }

  // Clears all jest.fn() mocks inside the Capacitor plugins.
  if (global.Capacitor && global.Capacitor.Plugins) {
    for (const key in global.Capacitor.Plugins) {
      if (global.Capacitor.Plugins[key].reset && typeof global.Capacitor.Plugins[key].reset === 'function') {
        global.Capacitor.Plugins[key].reset();
      } else {
        for (const prop in global.Capacitor.Plugins[key]) {
          if (jest.isMockFunction(global.Capacitor.Plugins[key][prop])) {
            global.Capacitor.Plugins[key][prop].mockClear();
          }
        }
      }
    }
  }
});
