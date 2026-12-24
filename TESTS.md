# Project Testing Strategy

This document describes the architecture and conventions for the unit and integration tests in this project. Following these guidelines is crucial to keep the test suite stable and maintainable.

## Commands

-   **Run lint, type check and all unit tests:**
    ```bash
    npm run verify
    ```
-   **Run all unit tests:**
    ```bash
    npm test
    ```
-   **Run the tests and see the coverage report:**
    ```bash
    npm test -- --coverage
    ```
-   **Run the real browser tests (Playwright / Chromium, in `e2e/`):**
    ```bash
    npm run test:e2e
    ```

## Mock Architecture

The test setup is based on a `JSDOM` environment with `babel-jest` and a global setup file, `jest.setup.cjs`, that prepares the environment before the tests run.

### 1. `jest.setup.cjs`

This file is the heart of our test environment. It contains mocks for:

-   **Browser APIs:** Simulates APIs such as `TextEncoder` and `HTMLCanvasElement` that don't exist in JSDOM but that Phaser or our libraries expect to find.
-   **Phaser class mocks:** To avoid loading the full Phaser library (which is heavy and needs a real canvas), we created mock classes that simulate the behavior of Phaser's `GameObjects`.
    -   **Mock classes:** `FakeGameObject`, `Container`, `Sprite`, `Text`, `Graphics`, `Shape`.
    -   **Fluent API:** Most methods of these classes (such as `.setDepth()`, `.setFill()`, etc.) use `return this;` to allow method chaining, just like in Phaser.
-   **Phaser `Scene` mock:** The `Scene` class is mocked to provide the "systems" the game code uses, such as `scene.add` (to create objects), `scene.tweens` and `scene.events`.

### 2. `localStorage` mock (`localStorageMock.js`)

**Problem:** The `global.localStorage` object provided by JSDOM is a `Proxy` that conflicts with the `jest.fn()` spies we need to watch calls in our tests.

**Solution:** We use a **dependency injection** strategy:
1.  An explicit mock was created in `www/src/managers/__mocks__/localStorageMock.js`. This simple object DOES have `jest.fn()` methods we can spy on.
2.  The `Storage.js` manager imports and uses this `localStorageMock` when `process.env.NODE_ENV === 'test'`.
3.  The tests in `Storage.test.js` also import and use `localStorageMock` for their assertions.

This strategy completely avoids conflicts with JSDOM and makes the tests robust.

### 3. `Capacitor` mock

The `global.Capacitor` object is mocked in `jest.setup.cjs` to simulate a native environment and let code that depends on Capacitor plugins (such as `Preferences`) run without errors.

## Guide to Writing New Tests

### Testing UI Components (Phaser)

Many UI components react to input events. The best way to test them is by **simulating the event**, not by calling the handler method directly.

**Example (`Switch.test.js`):**

```javascript
// WRONG: Calls the method directly, skipping the event and its side effects.
// instance.toggle();

// RIGHT: Simulates the 'pointerup' event on the component's interactive area.
// This runs all the handler logic, including the call to toggle() and to AudioManager.
instance.inputArea.emit('pointerup');

expect(AudioManager.playSFX).toHaveBeenCalledWith(mockScene, ASSET_KEYS.AUDIO.SFX_BUTTON);
```

### Testing Managers

-   **If a manager uses `Storage`:** Just import `localStorageMock` in your test file and use it to set up state or to make assertions.

    ```javascript
    import { localStorageMock } from './__mocks__/localStorageMock.js';

    it('should get an item', async () => {
      // Set up the mock state
      localStorageMock.getItem.mockReturnValueOnce('"testValue"');

      const value = await Storage.get('testKey');

      // Assert
      expect(localStorageMock.getItem).toHaveBeenCalledWith('testKey');
      expect(value).toBe('testValue');
    });
    ```

-   **If a manager uses `Capacitor`:** You can change the behavior of the `Capacitor.Plugins` mocks directly in your test, since they are defined globally.

### Conventions

-   Test names, comments and log messages are written in English.
-   Test files live next to the code they test (`Something.js` → `Something.test.js`).
