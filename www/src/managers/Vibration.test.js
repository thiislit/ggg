import { vibrate } from './Vibration.js';
import { DataManager } from './DataManager.js';

describe('vibrate', () => {
    beforeEach(() => {
        navigator.vibrate = jest.fn();
    });

    it('vibrates when VIBRATION is on', () => {
        DataManager.settings.vibrate = true;
        vibrate(20);
        expect(navigator.vibrate).toHaveBeenCalledWith(20);
    });

    it('never vibrates when the player turned VIBRATION off', () => {
        DataManager.settings.vibrate = false;
        vibrate([200, 50, 200]);
        expect(navigator.vibrate).not.toHaveBeenCalled();
    });

    it('does nothing on devices without vibration', () => {
        DataManager.settings.vibrate = true;
        delete navigator.vibrate;
        expect(() => vibrate(20)).not.toThrow();
    });
});
