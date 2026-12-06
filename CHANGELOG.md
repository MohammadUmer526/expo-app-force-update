# Changelog

## 1.1.0 - 2026-12-06

### Fixed

- **Version comparison.** Versions are now compared number by number, so `1.10.0` is higher than `1.9.0` and `2.0` equals `2.0.0`. Suffixes such as `-beta.1` are ignored. A force update and the optional-update callback only fire when the remote version is **higher** than the installed one, so rolling the remote version back no longer forces an update.
- **Unknown versions.** An empty `currentVersion`, or a response without `versionNumber`, now reports nothing. Before, the optional-update callback fired for an empty `currentVersion`, and a missing `versionNumber` threw a `TypeError`.
- **Re-fetch loop.** Passing inline functions (`fetchVersionData`, callbacks) made the hook fetch again after every render. The hook now always reads the latest config without re-running its effects.
- **`checkOnAppForeground: false`** no longer turns off the check on mount. The mount check always runs; the option only controls re-checks when the app returns to the foreground.
- **Overlapping checks.** Mount, foreground, interval and manual checks share one running check. A second call returns the running check's promise instead of sending another request.
- **Unmounted components.** No state updates or callbacks happen after the component unmounts.
- **Store links.** The App Store id is read from the `/id123456789` part of a link only, not from the word `id` inside a name.

### Added

- `checkIntervalMs`: re-check every N ms while the hook is mounted and the app is in the foreground. Ticks that fire in the background are skipped. It was in the types but did nothing. Unset, `0` and negative values turn it off.
- `fetchTimeoutMs` (default `10000`): a fetch that takes too long is reported through `onError` and `isLoading` returns to `false`. `Infinity` disables the timeout.
- `iosAppId`, `androidPackage` and `storeUrl` options, so `openAppStore` no longer depends on the Expo config. The standalone `openAppStore(options)` takes the same options. When no link can be built, the error names the option to set.
- `LICENSE` (MIT) is now in the repo and the published package.

### Changed

- **Peer dependencies:** `react >=17.0.0`, `react-native >=0.65.0`, `expo-constants >=13.0.0`. React Native 0.65 is the first version where `AppState.addEventListener` returns a subscription with `.remove()`, which the hook needs. The open-ended ranges were checked against the types of the newest React Native and expo-constants, not by running an app on the newest SDK.
- `getStoreUrls()` returns `undefined` instead of `''` when there is no web link. On Android it now also builds a Play Store link from the package name.
- Console output (`Force update check failed`, `Failed to open store app`) is only printed in development (`__DEV__`).
- `@types/react-native` is replaced by `react-native` and `expo-constants` as dev dependencies. React Native ships its own types.
- Unit tests (jest) now run before every publish (`prepublishOnly`), and a failing test stops the publish. Test files are excluded from the build and are not part of the package.
- `package.json` now has `homepage` and `bugs` links.
- README: the options table, store links section and examples are updated.
