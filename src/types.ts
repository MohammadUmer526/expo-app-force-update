/**
 * Response format from your version check API
 */
export interface VersionCheckResponse {
    versionNumber: string;
    isForceUpdate: boolean;
    id?: number | string;
    createdAt?: string;
    publishedAt?: string;
    updatedAt?: string;
}

/**
 * Where to send users to update. All optional: anything missing is read
 * from the Expo config (ios.appStoreUrl, android.package, android.playStoreUrl).
 */
export interface StoreOptions {
    /**
     * Numeric App Store id, e.g. "123456789" (an "id" prefix is accepted too)
     */
    iosAppId?: string | number;

    /**
     * Android package name, e.g. "com.example.app"
     */
    androidPackage?: string;

    /**
     * Explicit store link. Replaces the web link on every platform, so use
     * Platform.select if iOS and Android need different links.
     */
    storeUrl?: string;
}

/**
 * Configuration options for useForceUpdate hook
 */
export interface UseForceUpdateConfig extends StoreOptions {
    /**
     * Function that fetches version data from your API
     * Should return VersionCheckResponse
     */
    fetchVersionData: () => Promise<VersionCheckResponse>;

    /**
     * Current app version (e.g., from Constants.expoConfig?.version)
     */
    currentVersion: string;

    /**
     * Optional callback when an update is required (force update)
     */
    onForceUpdateDetected?: (data: VersionCheckResponse) => void;

    /**
     * Optional callback when an optional update is available
     */
    onOptionalUpdateAvailable?: (data: VersionCheckResponse) => void;

    /**
     * Optional callback when update check fails
     */
    onError?: (error: Error) => void;

    /**
     * Re-check every N milliseconds while the hook is mounted and the app is in the foreground.
     * Disabled when unset, 0, negative or not a finite number (default: disabled)
     */
    checkIntervalMs?: number;

    /**
     * Give up on fetchVersionData after N milliseconds and report it through onError
     * (default: 10000). Unset, 0 or negative values use the default; Infinity disables the timeout.
     */
    fetchTimeoutMs?: number;

    /**
     * Whether to re-check each time the app returns to the foreground (default: true).
     * The check on mount always runs, whatever this is set to.
     */
    checkOnAppForeground?: boolean;
}

/**
 * Return type of useForceUpdate hook
 */
export interface UseForceUpdateReturn {
    shouldForceUpdate: boolean;
    isLoading: boolean;
    error: Error | null;
    openAppStore: () => Promise<void>;
    manualCheck: () => Promise<void>;
}