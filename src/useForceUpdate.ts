import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { UseForceUpdateConfig, UseForceUpdateReturn } from './types';
import { compareVersions, isUpdateRequired, openAppStore } from './utils';

export const useForceUpdate = (config: UseForceUpdateConfig): UseForceUpdateReturn => {
    const { checkOnAppForeground = true, checkIntervalMs } = config;

    // Always holds the latest config, so manualCheck can stay stable (no deps)
    // even when the caller passes inline functions that change every render.
    const configRef = useRef(config);
    configRef.current = config;

    const [shouldForceUpdate, setShouldForceUpdate] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<Error | null>(null);

    /**
     * Check if app needs updating
     */
    const manualCheck = useCallback(async () => {
        const {
            fetchVersionData,
            currentVersion,
            onForceUpdateDetected,
            onOptionalUpdateAvailable,
            onError,
        } = configRef.current;

        setIsLoading(true);
        setError(null);

        try {
            const versionData = await fetchVersionData();

            const needsUpdate = isUpdateRequired(
                versionData.versionNumber,
                currentVersion,
                versionData.isForceUpdate
            );

            setShouldForceUpdate(needsUpdate);

            // Trigger callbacks
            if (needsUpdate) {
                onForceUpdateDetected?.(versionData);
            } else if (compareVersions(versionData.versionNumber, currentVersion) > 0) {
                // Newer version available but not forced
                onOptionalUpdateAvailable?.(versionData);
            }
        } catch (err) {
            const error = err instanceof Error ? err : new Error(String(err));
            setError(error);
            onError?.(error);
            console.log('Force update check failed:', error);
        } finally {
            setIsLoading(false);
        }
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
     * Check every `checkIntervalMs` milliseconds while the hook is mounted
     */
    useEffect(() => {
        if (intervalMs === undefined) return;

        const timer = setInterval(manualCheck, intervalMs);

        return () => clearInterval(timer);
    }, [manualCheck, intervalMs]);

    return {
        shouldForceUpdate,
        isLoading,
        error,
        openAppStore,
        manualCheck,
    };
};