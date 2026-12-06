// version.ts is pure: no module mocks here on purpose.
import { compareVersions, isNewerVersion } from '../version';

describe('compareVersions', () => {
    // The five cases that matter most
    it('1.10.0 is higher than 1.9.0 (numeric, not alphabetical)', () => {
        expect(compareVersions('1.10.0', '1.9.0')).toBe(1);
    });

    it('2.0 equals 2.0.0 (missing pieces count as 0)', () => {
        expect(compareVersions('2.0', '2.0.0')).toBe(0);
    });

    it('2.0.0 is lower than 2.1.0 (the rollback case)', () => {
        expect(compareVersions('2.0.0', '2.1.0')).toBe(-1);
    });

    it('1.0.0 equals 1.0.0', () => {
        expect(compareVersions('1.0.0', '1.0.0')).toBe(0);
    });

    it('1.0.0-beta equals 1.0.0 (suffix ignored, fine for now)', () => {
        expect(compareVersions('1.0.0-beta', '1.0.0')).toBe(0);
    });

    describe('more cases', () => {
        it.each<[string, string, -1 | 0 | 1]>([
            ['2.0.0', '1.0.0', 1],
            ['1.0.0', '2.0.0', -1],
            ['2.0.0', '2.0', 0],
            ['2', '2.0.1', -1],
            ['  1.0.0  ', '1.0.0', 0], // trimmed
            ['1.0.0+build5', '1.0.0', 0],
            ['1.0.1-beta.1', '1.0.0', 1], // suffix stripped, pieces compared
            ['1.0.0-rc.2', '1.0.1-beta.9', -1],
            ['abc', '0.0.0', 0], // never NaN
            ['', '0', 0],
        ])('compareVersions(%p, %p) = %p', (a, b, expected) => {
            expect(compareVersions(a, b)).toBe(expected);
        });
    });
});

describe('isNewerVersion', () => {
    it('is true only when the remote version is higher', () => {
        expect(isNewerVersion('2.0.0', '1.0.0')).toBe(true);
        expect(isNewerVersion('1.0.0', '1.0.0')).toBe(false);
        expect(isNewerVersion('1.0.0', '2.0.0')).toBe(false);
    });

    it('is false when the current version is empty', () => {
        expect(isNewerVersion('2.0.0', '')).toBe(false);
    });

    it('is false (and does not throw) when the remote version is empty or missing', () => {
        expect(isNewerVersion('', '1.0.0')).toBe(false);
        expect(isNewerVersion(undefined as unknown as string, '1.0.0')).toBe(false);
    });
});
