import { Linking, Platform } from 'react-native';
import Constants from 'expo-constants';


export const getStoreUrls = () => {
    const webUrl = Platform.select({
        android: Constants.expoConfig?.android?.playStoreUrl || '',
        ios: Constants.expoConfig?.ios?.appStoreUrl || '',
    }) as string;

    if (Platform.OS === 'android') {
        const packageName = Constants.expoConfig?.android?.package;
        return {
            nativeUrl: packageName ? `market://details?id=${packageName}` : undefined,
            webUrl,
        };
    }

    // iOS
    const appStoreId = webUrl?.match(/id(\d+)/)?.[1];
    return {
        nativeUrl: appStoreId ? `itms-apps://apps.apple.com/app/id${appStoreId}` : undefined,
        webUrl,
    };
};


export const compareVersions = (a: string, b: string): -1 | 0 | 1 => {
    const parse = (version: string): number[] =>
        version
            .trim()
            .split(/[-+]/)[0]
            .split('.')
            .map((piece) => parseInt(piece, 10) || 0);

    const partsA = parse(a);
    const partsB = parse(b);
    const length = Math.max(partsA.length, partsB.length);

    for (let i = 0; i < length; i++) {
        const pieceA = partsA[i] ?? 0;
        const pieceB = partsB[i] ?? 0;
        if (pieceA !== pieceB) {
            return pieceA < pieceB ? -1 : 1;
        }
    }

    return 0;
};


export const isUpdateRequired = (
    remoteVersion: string,
    currentVersion: string,
    isForceUpdate: boolean
): boolean => {
    if (!remoteVersion || !currentVersion || !isForceUpdate) {
        return false;
    }

    // Only force an update when the remote version is higher than the installed one
    return compareVersions(remoteVersion, currentVersion) > 0;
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
 * Open the app store
 */
export const openAppStore = async (): Promise<void> => {
    const { nativeUrl, webUrl } = getStoreUrls();

    if (nativeUrl) {
        try {
            await Linking.openURL(nativeUrl);
            return;
        } catch (error) {
            console.log('Failed to open store app, falling back to web URL', error);
        }
    }

    if (webUrl) {
        try {
            await Linking.openURL(webUrl);
            return;
        } catch (error) {
            console.log('Failed to open store', error);
            throw error;
        }
    }

    throw new Error('No store URL available for your platform');
};