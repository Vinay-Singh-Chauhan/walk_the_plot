import { artAssets, svgToDataUri, type ClueIconKey, type LampState, type TaraMood } from './art/index.ts';
import { paintArt } from './theme/paintArt.ts';
import { DEFAULT_THEME, type ThemeId } from './theme/themes.ts';

export type ArtAssetKey = keyof typeof artAssets;

const uriCache = new Map<string, string>();

/** Each picture is painted once per theme, the first time that theme shows it. */
export function getArtDataUri(key: ArtAssetKey, theme: ThemeId = DEFAULT_THEME): string {
  const cacheKey = `${theme}/${key}`;
  const cached = uriCache.get(cacheKey);
  if (cached) {
    return cached;
  }
  const uri = svgToDataUri(paintArt(key, artAssets[key].svg, theme));
  uriCache.set(cacheKey, uri);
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

export const taraMoodArt: Readonly<Record<TaraMood, ArtAssetKey>> = {
  curious: 'taraCurious',
  listening: 'taraListening',
  thinking: 'taraThinking',
  pleased: 'taraPleased',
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
