import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { UseForceUpdateConfig, UseForceUpdateReturn } from './types';
import {
    debugLog,
    isUpdateRequired,
    openAppStore,
    resolveFetchTimeout,
    withTimeout,
} from './utils';
import { isNewerVersion } from './version';

export const useForceUpdate = (config: UseForceUpdateConfig): UseForceUpdateReturn => {
    const { checkOnAppForeground = true, checkIntervalMs } = config;

    // Always holds the latest config, so manualCheck can stay stable (no deps)
    // even when the caller passes inline functions that change every render.
    const configRef = useRef(config);
    configRef.current = config;

    const [shouldForceUpdate, setShouldForceUpdate] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<Error | null>(null);

    // False once the component has unmounted, so a slow fetch can't update state
    // or fire callbacks afterwards. Re-set to true on mount for StrictMode's re-run.
    const isMountedRef = useRef(true);
    useEffect(() => {
        isMountedRef.current = true;
        return () => {
            isMountedRef.current = false;
        };
    }, []);

    // The check that is currently running, if any
    const inFlightRef = useRef<Promise<void> | null>(null);

    /**
     * Check if app needs updating.
     * If a check is already running (mount, foreground, interval or an earlier
     * manual call), no second fetch is started. The caller gets the running
     * check's promise, so `await manualCheck()` still resolves only once it's done.
     */
    const manualCheck = useCallback((): Promise<void> => {
        if (inFlightRef.current) return inFlightRef.current;

        const run = async () => {
            const {
                fetchVersionData,
                currentVersion,
                onForceUpdateDetected,
                onOptionalUpdateAvailable,
                onError,
                fetchTimeoutMs,
            } = configRef.current;

            if (isMountedRef.current) {
                setIsLoading(true);
                setError(null);
            }

            try {
                const versionData = await withTimeout(
                    fetchVersionData(),
                    resolveFetchTimeout(fetchTimeoutMs)
                );

                if (!isMountedRef.current) return;

                const needsUpdate = isUpdateRequired(
                    versionData.versionNumber,
                    currentVersion,
                    versionData.isForceUpdate
                );

                setShouldForceUpdate(needsUpdate);

                // Trigger callbacks
                if (needsUpdate) {
                    onForceUpdateDetected?.(versionData);
                } else if (isNewerVersion(versionData.versionNumber, currentVersion)) {
                    // Newer version available but not forced
                    onOptionalUpdateAvailable?.(versionData);
                }
            } catch (err) {
                const error = err instanceof Error ? err : new Error(String(err));
                debugLog('Force update check failed:', error);

                if (!isMountedRef.current) return;

                setError(error);
                onError?.(error);
            } finally {
                if (isMountedRef.current) {
                    setIsLoading(false);
                }
            }
        };

        const promise = run();
        inFlightRef.current = promise;

        // Free the slot once the check settles (success, error or timeout)
        const release = () => {
            if (inFlightRef.current === promise) inFlightRef.current = null;
        };
        promise.then(release, release);

        return promise;
    }, []);

    /**
     * Open the store using the ids / link given to the hook, so they never have to be
     * passed twice. Takes no arguments on purpose: it is often used as `onPress={openAppStore}`,
     * which would otherwise hand it the press event.
     */
    const openStore = useCallback((): Promise<void> => {
        const { iosAppId, androidPackage, storeUrl } = configRef.current;
        return openAppStore({ iosAppId, androidPackage, storeUrl });
    }, []);

    // Only a positive, finite number enables the interval check.
    // Unset, 0, negative, NaN and Infinity are ignored.
    const intervalMs =
        typeof checkIntervalMs === 'number' && Number.isFinite(checkIntervalMs) && checkIntervalMs > 0
            ? checkIntervalMs
            : undefined;

    /**
     * Check once on mount (always runs, regardless of the other options)
     */
    useEffect(() => {
        manualCheck();
    }, [manualCheck]);

    /**
     * Check every time the app returns to the foreground
     */
    useEffect(() => {
        if (!checkOnAppForeground) return;

        const subscription = AppState.addEventListener('change', (status) => {
            if (status === 'active') {
                manualCheck();
            }
        });

        return () => subscription.remove();
    }, [manualCheck, checkOnAppForeground]);

    /**
     * Check every `checkIntervalMs` milliseconds while the hook is mounted.
     * Ticks that fire while the app is in the background are skipped; the
     * foreground check (or the next tick) picks the update up instead.
     */
    useEffect(() => {
        if (intervalMs === undefined) return;

        const timer = setInterval(() => {
            if (AppState.currentState === 'active') {
                manualCheck();
            }
        }, intervalMs);

        return () => clearInterval(timer);
    }, [manualCheck, intervalMs]);

    return {
        shouldForceUpdate,
        isLoading,
        error,
        openAppStore: openStore,
        manualCheck,
    };
};