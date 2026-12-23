const ConfigManager = require('../scripts/config-manager');

describe('ConfigManager', () => {
    let config;

    beforeEach(() => {
        config = new ConfigManager();
    });

    test('should set and get values correctly', () => {
        config.set('theme', 'purple');
        expect(config.get('theme')).toBe('purple');
    });

    test('choosing a preset position clears the dragged orb location', () => {
        config.set('orbPosition', { x: -250, y: 120 });
        config.set('position', 'top-left');

        expect(config.get('position')).toBe('top-left');
        expect(config.get('orbPosition')).toBeNull();
    });

    test('should return default window size', () => {
        const size = config.getWindowSize('medium');
        expect(size).toEqual({ width: 350, height: 450 });
    });

    test('should return correct theme colors for cyan', () => {
        const colors = config.getThemeColors('cyan');
        expect(colors.core).toBe('#00f2ff');
    });

    // Add more tests as needed
});
