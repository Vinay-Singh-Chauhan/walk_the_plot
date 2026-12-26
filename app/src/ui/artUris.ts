import { artAssets, svgToDataUri, type ClueIconKey, type LampState, type TaraMood } from './art/index.ts';

export type ArtAssetKey = keyof typeof artAssets;

const uriCache = new Map<ArtAssetKey, string>();

export function getArtDataUri(key: ArtAssetKey): string {
  const cached = uriCache.get(key);
  if (cached) {
    return cached;
  }
  const uri = svgToDataUri(artAssets[key].svg);
  uriCache.set(key, uri);
  return uri;
}

export const artUris: Readonly<Record<ArtAssetKey, string>> = {
  archFrame: getArtDataUri('archFrame'),
  horizonBackdrop: getArtDataUri('horizonBackdrop'),
  propShopLeft: getArtDataUri('propShopLeft'),
  propShopRight: getArtDataUri('propShopRight'),
  propLampGlow: getArtDataUri('propLampGlow'),
  propLampDark: getArtDataUri('propLampDark'),
  propPalm: getArtDataUri('propPalm'),
  personElder: getArtDataUri('personElder'),
  personFamily: getArtDataUri('personFamily'),
  taraCurious: getArtDataUri('taraCurious'),
  taraListening: getArtDataUri('taraListening'),
  taraThinking: getArtDataUri('taraThinking'),
  taraPleased: getArtDataUri('taraPleased'),
  cluePothole: getArtDataUri('cluePothole'),
  clueGarbage: getArtDataUri('clueGarbage'),
  clueStreetlight: getArtDataUri('clueStreetlight'),
  clueClear: getArtDataUri('clueClear'),
  brassBell: getArtDataUri('brassBell'),
  voiceRibbon: getArtDataUri('voiceRibbon'),
  facadeChai: getArtDataUri('facadeChai'),
  facadeHaveli: getArtDataUri('facadeHaveli'),
  facadeHome: getArtDataUri('facadeHome'),
  propNeem: getArtDataUri('propNeem'),
  propToran: getArtDataUri('propToran'),
  personVendor: getArtDataUri('personVendor'),
  personWalker: getArtDataUri('personWalker'),
  personChildren: getArtDataUri('personChildren'),
  groundPaving: getArtDataUri('groundPaving'),
};

export const taraMoodUris: Readonly<Record<TaraMood, string>> = {
  curious: artUris.taraCurious,
  listening: artUris.taraListening,
  thinking: artUris.taraThinking,
  pleased: artUris.taraPleased,
};

export const clueIconUris: Readonly<Record<ClueIconKey, string>> = {
  POTHOLE: artUris.cluePothole,
  GARBAGE: artUris.clueGarbage,
  STREETLIGHT: artUris.clueStreetlight,
  CLEAR: artUris.clueClear,
};

export const lampStateUris: Readonly<Record<LampState, string>> = {
  glow: artUris.propLampGlow,
  dark: artUris.propLampDark,
};
