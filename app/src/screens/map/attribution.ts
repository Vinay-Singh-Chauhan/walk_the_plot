import type L from 'leaflet';

/** Credits Leaflet by name only. Its default label carries a national flag, which reads as part of our map. */
export function creditLeaflet(map: L.Map): void {
  map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
}
