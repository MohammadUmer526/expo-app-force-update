import { Linking, Platform } from 'react-native';
import Constants from 'expo-constants';
import { buildStoreUrls, getMissingStoreUrlMessage } from './store';
import type { StoreOptions } from './types';
import { isNewerVersion } from './version';

/**
 * Get the store links for the current platform.
 * Reads Platform.OS and the Expo config, then lets buildStoreUrls do the work.
 */
export const getStoreUrls = (options?: StoreOptions) =>
    buildStoreUrls({
        platform: Platform.OS,
        expoConfig: Constants.expoConfig,
        iosAppId: options?.iosAppId,
        androidPackage: options?.androidPackage,
        storeUrl: options?.storeUrl,
    });

/**
 * True only for a force update whose remote version is higher than the installed one.
 */
export const isUpdateRequired = (
    remoteVersion: string,
    currentVersion: string,
    isForceUpdate: boolean
): boolean => {
    if (!isForceUpdate) {
        return false;
    }

    // Only force an update when the remote version is higher than the installed one
    return isNewerVersion(remoteVersion, currentVersion);
};

export const DEFAULT_FETCH_TIMEOUT_MS = 10000;

/**
 * Turn the fetchTimeoutMs option into the value actually used.
 * Unset, 0, negative and NaN fall back to the default. Infinity means "no timeout".
 */
export const resolveFetchTimeout = (value?: number): number =>
    typeof value === 'number' && value > 0 ? value : DEFAULT_FETCH_TIMEOUT_MS;

/**
 * Resolve with `promise`, or reject with an Error if it takes longer than `ms`.
 * The timer is always cleared once the promise settles. Infinity disables the timeout.
 */
export const withTimeout = async <T>(promise: Promise<T>, ms: number): Promise<T> => {
    if (!Number.isFinite(ms)) return promise;

    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
        // setTimeout overflows (fires at once) above 2^31 - 1 ms
        timer = setTimeout(
            () => reject(new Error(`Version check timed out after ${ms}ms`)),
            Math.min(ms, 2147483647)
        );
    });

    try {
        return await Promise.race([promise, timeout]);
    } finally {
        if (timer !== undefined) clearTimeout(timer);
    }
};

/**
 * console.log in development only, so nothing is printed in a production build.
 * `__DEV__` is a React Native global; the typeof check keeps this safe in Node and tests.
 */
export const debugLog = (...args: unknown[]): void => {
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
        console.log(...args);
    }
};

/**
 * Open the app store. Options are optional: anything missing is read from the Expo config.
 */
export const openAppStore = async (options?: StoreOptions): Promise<void> => {
    const { nativeUrl, webUrl } = getStoreUrls(options);

    if (nativeUrl) {
        try {
            await Linking.openURL(nativeUrl);
            return;
        } catch (error) {
            debugLog('Failed to open store app, falling back to web URL', error);
        }
    }

    if (webUrl) {
        // If this fails, the rejection reaches the caller
        await Linking.openURL(webUrl);
        return;
    }

    throw new Error(getMissingStoreUrlMessage(Platform.OS));
};