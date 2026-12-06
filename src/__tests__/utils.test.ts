import { Linking, Platform } from 'react-native';
import Constants from 'expo-constants';
import {
    DEFAULT_FETCH_TIMEOUT_MS,
    debugLog,
    getStoreUrls,
    isUpdateRequired,
    openAppStore,
    resolveFetchTimeout,
    withTimeout,
} from '../utils';

// utils.ts imports native-only modules, so replace them with plain objects
jest.mock('react-native', () => ({
    Platform: { OS: 'ios' },
    Linking: { openURL: jest.fn() },
}));
jest.mock('expo-constants', () => ({
    __esModule: true,
    default: { expoConfig: null },
}));

const openURL = Linking.openURL as jest.Mock;
const setPlatform = (os: string) => {
    (Platform as { OS: string }).OS = os;
};
const setExpoConfig = (config: unknown) => {
    (Constants as { expoConfig: unknown }).expoConfig = config;
};
const setDev = (value: boolean | undefined) => {
    if (value === undefined) delete (globalThis as { __DEV__?: boolean }).__DEV__;
    else (globalThis as { __DEV__?: boolean }).__DEV__ = value;
};

describe('isUpdateRequired', () => {
    it.each<[string, string, boolean, boolean]>([
        ['2.0.0', '1.0.0', true, true], // higher and forced
        ['2.0.0', '1.0.0', false, false], // higher but not forced
        ['2.0.0', '2.1.0', true, false], // rollback never forces
        ['2.0', '2.0.0', true, false], // equal after padding
        ['2.0.0', '', true, false], // unknown current version
        ['', '1.0.0', true, false], // unknown remote version
    ])('remote %p, current %p, forced %p => %p', (remote, current, forced, expected) => {
        expect(isUpdateRequired(remote, current, forced)).toBe(expected);
    });
});

describe('resolveFetchTimeout', () => {
    it('uses a positive number as given', () => {
        expect(resolveFetchTimeout(2000)).toBe(2000);
        expect(resolveFetchTimeout(Infinity)).toBe(Infinity);
    });

    it.each([undefined, 0, -1, NaN])('falls back to the default for %p', (value) => {
        expect(resolveFetchTimeout(value)).toBe(DEFAULT_FETCH_TIMEOUT_MS);
    });

    it('defaults to 10 seconds', () => {
        expect(DEFAULT_FETCH_TIMEOUT_MS).toBe(10000);
    });
});

describe('withTimeout', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it('resolves with the value and clears its timer when the promise wins', async () => {
        await expect(withTimeout(Promise.resolve('ok'), 1000)).resolves.toBe('ok');
        expect(jest.getTimerCount()).toBe(0);
    });

    it('passes the promise error through and clears its timer', async () => {
        await expect(withTimeout(Promise.reject(new Error('boom')), 1000)).rejects.toThrow('boom');
        expect(jest.getTimerCount()).toBe(0);
    });

    it('rejects with a timeout error when the promise is too slow', async () => {
        const result = withTimeout(new Promise<string>(() => {}), 50);
        const assertion = expect(result).rejects.toThrow('Version check timed out after 50ms');
        jest.advanceTimersByTime(50);
        await assertion;
    });

    it('does not cause an unhandled rejection when the promise fails after the timeout', async () => {
        let rejectLate: (error: Error) => void = () => {};
        const slow = new Promise<string>((_, reject) => {
            rejectLate = reject;
        });
        const result = withTimeout(slow, 50);
        const assertion = expect(result).rejects.toThrow('timed out');
        jest.advanceTimersByTime(50);
        await assertion;
        rejectLate(new Error('too late')); // must not blow up
        await Promise.resolve();
    });

    it('uses no timer at all for Infinity', async () => {
        await expect(withTimeout(Promise.resolve(1), Infinity)).resolves.toBe(1);
        expect(jest.getTimerCount()).toBe(0);
    });

    it('caps huge values, because setTimeout fires at once above 2^31 - 1', async () => {
        const spy = jest.spyOn(globalThis, 'setTimeout');
        await withTimeout(Promise.resolve(1), 1e12);
        expect(spy).toHaveBeenCalledWith(expect.any(Function), 2147483647);
        spy.mockRestore();
    });
});

describe('debugLog', () => {
    let log: jest.SpyInstance;
    beforeEach(() => {
        log = jest.spyOn(console, 'log').mockImplementation(() => {});
    });
    afterEach(() => {
        log.mockRestore();
        setDev(undefined);
    });

    it('prints in development (__DEV__ true)', () => {
        setDev(true);
        debugLog('hello', 1);
        expect(log).toHaveBeenCalledWith('hello', 1);
    });

    it.each([false, undefined])('is silent when __DEV__ is %p', (value) => {
        setDev(value);
        debugLog('hello');
        expect(log).not.toHaveBeenCalled();
    });
});

describe('getStoreUrls / openAppStore', () => {
    beforeEach(() => {
        openURL.mockReset();
        openURL.mockResolvedValue(undefined);
        setPlatform('ios');
        setExpoConfig(null);
        setDev(undefined);
    });

    it('getStoreUrls reads the platform and lets options override the Expo config', () => {
        setPlatform('android');
        setExpoConfig({ android: { package: 'com.cfg' } });
        expect(getStoreUrls().nativeUrl).toBe('market://details?id=com.cfg');
        expect(getStoreUrls({ androidPackage: 'com.override' }).nativeUrl).toBe(
            'market://details?id=com.override'
        );
    });

    it('opens the native iOS link first', async () => {
        await openAppStore({ iosAppId: '42' });
        expect(openURL).toHaveBeenCalledTimes(1);
        expect(openURL).toHaveBeenCalledWith('itms-apps://apps.apple.com/app/id42');
    });

    it('still works with no arguments (Expo config)', async () => {
        setExpoConfig({ ios: { appStoreUrl: 'https://apps.apple.com/app/id77' } });
        await openAppStore();
        expect(openURL).toHaveBeenCalledWith('itms-apps://apps.apple.com/app/id77');
    });

    it('falls back to the web link when the native link fails, without logging in production', async () => {
        const log = jest.spyOn(console, 'log').mockImplementation(() => {});
        setPlatform('android');
        openURL.mockRejectedValueOnce(new Error('no store app'));
        await openAppStore({ androidPackage: 'com.acme.app' });
        expect(openURL.mock.calls.map(([url]) => url)).toEqual([
            'market://details?id=com.acme.app',
            'https://play.google.com/store/apps/details?id=com.acme.app',
        ]);
        expect(log).not.toHaveBeenCalled();
        log.mockRestore();
    });

    it('rejects with the original error when the web link fails too', async () => {
        openURL.mockRejectedValue(new Error('cannot open'));
        await expect(openAppStore({ iosAppId: '1' })).rejects.toThrow('cannot open');
    });

    it('rejects with an error naming the option to set when no link can be built', async () => {
        await expect(openAppStore()).rejects.toThrow(/Pass iosAppId/);
        expect(openURL).not.toHaveBeenCalled();
    });
});
