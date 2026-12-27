import { artAssets, svgToDataUri, type ClueIconKey } from './art/index.ts';

export type ArtAssetKey = keyof typeof artAssets;

const uris = Object.fromEntries(
  (Object.keys(artAssets) as ArtAssetKey[]).map((key) => [key, svgToDataUri(artAssets[key].svg)]),
) as Record<ArtAssetKey, string>;

export const getArtDataUri = (key: ArtAssetKey): string => uris[key];

export const clueIconUris: Readonly<Record<ClueIconKey, string>> = {
  POTHOLE: uris.cluePothole,
  GARBAGE: uris.clueGarbage,
  STREETLIGHT: uris.clueStreetlight,
  CLEAR: uris.clueClear,
};

/** Map pins: a problem that waits, and one that is fixed. */
export const pinUris = { open: uris.pinOpen, fixed: uris.pinFixed } as const;
