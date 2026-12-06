import type { StoreOptions } from './types';

/**
 * The parts of the Expo config that are used to find the store links.
 * Declared here (instead of importing expo-constants) to keep this file pure.
 */
export interface StoreExpoConfig {
    ios?: { appStoreUrl?: string };
    android?: { package?: string; playStoreUrl?: string };
}

export interface BuildStoreUrlsInput extends StoreOptions {
    /** Platform.OS: 'ios', 'android', or anything else (web, windows, ...) */
    platform: string;
    expoConfig?: StoreExpoConfig | null;
}

export interface StoreUrls {
    /** Link that opens the store app directly (market:// or itms-apps://) */
    nativeUrl?: string;
    /** https link, used when the native link is missing or fails to open */
    webUrl?: string;
}

const clean = (value?: string | null): string | undefined => {
    const trimmed = typeof value === 'string' ? value.trim() : '';
    return trimmed || undefined;
};

// The "/id123456789" path segment of an App Store link. The leading "/" and the
// trailing boundary stop it matching "id" inside a name like ".../vid2go/..." or "/id2go/".
const APP_STORE_URL_ID = /\/id(\d+)(?=[/?#]|$)/;

// Accepts "123456789", 123456789 and "id123456789"
const parseIosAppId = (value?: string | number | null): string | undefined =>
    String(value ?? '')
        .trim()
        .match(/^(?:id)?(\d+)$/i)?.[1];

/**
 * Build the store links for a platform. Pure: reads nothing but its arguments.
 *
 * Where each value comes from (first one found wins):
 * - web link:     storeUrl, expo config store URL, a link built from the id / package
 * - iOS app id:   iosAppId, the id inside storeUrl, the id inside the expo config URL
 * - Android pkg:  androidPackage, expo config android.package
 */
export const buildStoreUrls = ({
    platform,
    iosAppId,
    androidPackage,
    storeUrl,
    expoConfig,
}: BuildStoreUrlsInput): StoreUrls => {
    const explicitUrl = clean(storeUrl);

    if (platform === 'android') {
        const packageName = clean(androidPackage) ?? clean(expoConfig?.android?.package);
        return {
            nativeUrl: packageName ? `market://details?id=${packageName}` : undefined,
            webUrl:
                explicitUrl ??
                clean(expoConfig?.android?.playStoreUrl) ??
                (packageName
                    ? `https://play.google.com/store/apps/details?id=${packageName}`
                    : undefined),
        };
    }

    if (platform === 'ios') {
        const configUrl = clean(expoConfig?.ios?.appStoreUrl);
        const appId =
            parseIosAppId(iosAppId) ?? (explicitUrl ?? configUrl)?.match(APP_STORE_URL_ID)?.[1];
        return {
            nativeUrl: appId ? `itms-apps://apps.apple.com/app/id${appId}` : undefined,
            webUrl:
                explicitUrl ?? configUrl ?? (appId ? `https://apps.apple.com/app/id${appId}` : undefined),
        };
    }

    // No native store app on other platforms, but an explicit link still works
    return { nativeUrl: undefined, webUrl: explicitUrl };
};

/**
 * Error message for when no link could be built, naming the option to set.
 */
export const getMissingStoreUrlMessage = (platform: string): string => {
    if (platform === 'ios') {
        return 'No App Store URL available. Pass iosAppId (or storeUrl) to useForceUpdate or openAppStore, or set ios.appStoreUrl in your Expo config.';
    }
    if (platform === 'android') {
        return 'No Play Store URL available. Pass androidPackage (or storeUrl) to useForceUpdate or openAppStore, or set android.package in your Expo config.';
    }
    return `Opening the store is not supported on "${platform}". Pass storeUrl to useForceUpdate or openAppStore to open a link instead.`;
};
