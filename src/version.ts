// Pure version helpers: no React Native or Expo imports, so they are easy to unit test.

/**
 * Compare two dot-separated version strings numerically.
 * - Whitespace is trimmed.
 * - Suffixes such as "-beta.1" or "+build5" are stripped before comparing.
 * - Missing pieces count as 0, so "2.0" equals "2.0.0".
 * - Pieces that aren't numbers count as 0 (never NaN).
 * @returns -1 if a < b, 0 if a === b, 1 if a > b
 */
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

/**
 * True when `remoteVersion` is higher than `currentVersion`.
 * An empty or missing version on either side is never "newer", so nothing is
 * reported when a version is unknown (e.g. currentVersion could not be read).
 */
export const isNewerVersion = (remoteVersion: string, currentVersion: string): boolean =>
    !!remoteVersion && !!currentVersion && compareVersions(remoteVersion, currentVersion) > 0;
