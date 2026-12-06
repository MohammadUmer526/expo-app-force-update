// store.ts is pure: no module mocks here on purpose. If it ever imported
// react-native or expo-constants, this file would fail to load.
import { buildStoreUrls, getMissingStoreUrlMessage } from '../store';

const expoConfig = {
    ios: { appStoreUrl: 'https://apps.apple.com/us/app/x/id111' },
    android: {
        package: 'com.cfg',
        playStoreUrl: 'https://play.google.com/store/apps/details?id=com.cfg&hl=en',
    },
};

describe('buildStoreUrls', () => {
    it('Android with only a package: market:// link and a Play Store web link', () => {
        expect(buildStoreUrls({ platform: 'android', androidPackage: 'com.acme.app' })).toEqual({
            nativeUrl: 'market://details?id=com.acme.app',
            webUrl: 'https://play.google.com/store/apps/details?id=com.acme.app',
        });
    });

    it('iOS with iosAppId: itms-apps:// link and an apps.apple.com web link', () => {
        expect(buildStoreUrls({ platform: 'ios', iosAppId: '123456789' })).toEqual({
            nativeUrl: 'itms-apps://apps.apple.com/app/id123456789',
            webUrl: 'https://apps.apple.com/app/id123456789',
        });
    });

    it('iOS with no id and no URL: both undefined', () => {
        expect(buildStoreUrls({ platform: 'ios' })).toEqual({
            nativeUrl: undefined,
            webUrl: undefined,
        });
    });

    describe('an explicit storeUrl wins over everything else', () => {
        it('on iOS', () => {
            const { webUrl } = buildStoreUrls({
                platform: 'ios',
                iosAppId: '222',
                storeUrl: 'https://example.com/get',
                expoConfig,
            });
            expect(webUrl).toBe('https://example.com/get');
        });

        it('on Android', () => {
            const { webUrl } = buildStoreUrls({
                platform: 'android',
                androidPackage: 'com.x',
                storeUrl: 'https://example.com/get',
                expoConfig,
            });
            expect(webUrl).toBe('https://example.com/get');
        });
    });

    describe('Expo config fallbacks', () => {
        it('iOS: reads the app id from ios.appStoreUrl', () => {
            expect(buildStoreUrls({ platform: 'ios', expoConfig })).toEqual({
                nativeUrl: 'itms-apps://apps.apple.com/app/id111',
                webUrl: 'https://apps.apple.com/us/app/x/id111',
            });
        });

        it('Android: reads android.package and android.playStoreUrl', () => {
            expect(buildStoreUrls({ platform: 'android', expoConfig })).toEqual({
                nativeUrl: 'market://details?id=com.cfg',
                webUrl: 'https://play.google.com/store/apps/details?id=com.cfg&hl=en',
            });
        });

        it('an explicit iosAppId beats the id in the config URL', () => {
            expect(buildStoreUrls({ platform: 'ios', iosAppId: '999', expoConfig }).nativeUrl).toBe(
                'itms-apps://apps.apple.com/app/id999'
            );
        });

        it('an explicit androidPackage beats the config package', () => {
            expect(
                buildStoreUrls({ platform: 'android', androidPackage: 'com.override', expoConfig })
                    .nativeUrl
            ).toBe('market://details?id=com.override');
        });

        it('a null expoConfig is fine', () => {
            expect(buildStoreUrls({ platform: 'android', expoConfig: null })).toEqual({
                nativeUrl: undefined,
                webUrl: undefined,
            });
        });
    });

    describe('iosAppId formats', () => {
        it.each<[string | number]>([['123'], ['id123'], [123], ['  123  ']])(
            'accepts %p',
            (iosAppId) => {
                expect(buildStoreUrls({ platform: 'ios', iosAppId }).nativeUrl).toBe(
                    'itms-apps://apps.apple.com/app/id123'
                );
            }
        );

        it('ignores a value that is not an id', () => {
            expect(buildStoreUrls({ platform: 'ios', iosAppId: 'not-an-id' })).toEqual({
                nativeUrl: undefined,
                webUrl: undefined,
            });
        });
    });

    describe('reading the id out of a link', () => {
        it('iOS: a storeUrl alone still gives a native link', () => {
            expect(
                buildStoreUrls({ platform: 'ios', storeUrl: 'https://apps.apple.com/app/id555' })
            ).toEqual({
                nativeUrl: 'itms-apps://apps.apple.com/app/id555',
                webUrl: 'https://apps.apple.com/app/id555',
            });
        });

        it.each<[string, string | undefined]>([
            ['https://apps.apple.com/us/app/vid2go/id555', 'id555'],
            ['https://apps.apple.com/us/app/my-id9-app/id555?mt=8', 'id555'],
            ['https://itunes.apple.com/app/id555#reviews', 'id555'],
            ['https://apps.apple.com/us/app/id2go/idle', undefined],
            ['https://example.com/vid2go', undefined],
        ])('only the /id123 path segment counts: %s', (storeUrl, id) => {
            expect(buildStoreUrls({ platform: 'ios', storeUrl }).nativeUrl).toBe(
                id ? `itms-apps://apps.apple.com/app/${id}` : undefined
            );
        });
    });

    it('treats blank strings as not set', () => {
        expect(
            buildStoreUrls({ platform: 'android', androidPackage: '  ', storeUrl: '' })
        ).toEqual({ nativeUrl: undefined, webUrl: undefined });
    });

    describe('other platforms', () => {
        it('web with a storeUrl: web link only', () => {
            expect(buildStoreUrls({ platform: 'web', storeUrl: 'https://example.com' })).toEqual({
                nativeUrl: undefined,
                webUrl: 'https://example.com',
            });
        });

        it('web without a storeUrl: nothing, even if ids are given', () => {
            expect(
                buildStoreUrls({ platform: 'web', iosAppId: '1', androidPackage: 'a.b' })
            ).toEqual({ nativeUrl: undefined, webUrl: undefined });
        });
    });
});

describe('getMissingStoreUrlMessage', () => {
    it('names iosAppId on iOS', () => {
        expect(getMissingStoreUrlMessage('ios')).toMatch(/Pass iosAppId/);
    });

    it('names androidPackage on Android', () => {
        expect(getMissingStoreUrlMessage('android')).toMatch(/Pass androidPackage/);
    });

    it('names storeUrl and the platform elsewhere', () => {
        const message = getMissingStoreUrlMessage('web');
        expect(message).toMatch(/Pass storeUrl/);
        expect(message).toContain('"web"');
    });
});
