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