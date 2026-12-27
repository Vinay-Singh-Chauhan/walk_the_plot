import { useEffect, useRef, useState, type ReactElement } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Button, Icon, lampStateUris } from '../../ui/index.ts';
import { creditLeaflet } from '../map/attribution.ts';
import { DEFAULT_MAP_CENTER, hasValidCoordinates } from './reviewModel.ts';

const OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTRIBUTION = '&copy; OpenStreetMap contributors';

export interface LeafletPinPickerProps {
  lat: number | null;
  lng: number | null;
  onPick: (lat: number, lng: number) => void;
  ariaLabel: string;
  hint: string;
  fallbackLabel: string;
  defaultCenter?: { readonly lat: number; readonly lng: number };
  locateLabel?: string;
  locateFailedLabel?: string;
  onLocate?: () => Promise<{ readonly lat: number; readonly lng: number } | null>;
}

function createPinIcon(): L.DivIcon {
  const img = `<img src="${lampStateUris.glow}" alt="" class="wtp-pin-marker-img" draggable="false" />`;
  return L.divIcon({
    className: 'wtp-pin-marker',
    html: `<div class="wtp-pin-marker-wrap">${img}</div>`,
    iconSize: [40, 48],
    iconAnchor: [20, 44],
  });
}

export function LeafletPinPicker({
  lat,
  lng,
  onPick,
  ariaLabel,
  hint,
  fallbackLabel,
  defaultCenter = DEFAULT_MAP_CENTER,
  locateLabel,
  locateFailedLabel,
  onLocate,
}: LeafletPinPickerProps): ReactElement {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onPickRef = useRef(onPick);
  const [mapFailed, setMapFailed] = useState(false);
  const [locateFailed, setLocateFailed] = useState(false);

  const hasPin = hasValidCoordinates(lat, lng);
  const initialLat = hasPin ? (lat as number) : defaultCenter.lat;
  const initialLng = hasPin ? (lng as number) : defaultCenter.lng;

  useEffect(() => {
    onPickRef.current = onPick;
  }, [onPick]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    let map: L.Map | null = null;
    try {
      map = L.map(container, {
        center: [initialLat, initialLng],
        zoom: 16,
        attributionControl: true,
        zoomControl: true,
      });

      L.tileLayer(OSM_TILE_URL, {
        maxZoom: 19,
        attribution: OSM_ATTRIBUTION,
      }).addTo(map);

      creditLeaflet(map);

      const marker = L.marker([initialLat, initialLng], {
        draggable: true,
        icon: createPinIcon(),
      }).addTo(map);

      marker.on('dragend', () => {
        const position = marker.getLatLng();
        onPickRef.current(Number(position.lat.toFixed(6)), Number(position.lng.toFixed(6)));
      });

      map.on('click', (event: L.LeafletMouseEvent) => {
        const nextLat = Number(event.latlng.lat.toFixed(6));
        const nextLng = Number(event.latlng.lng.toFixed(6));
        marker.setLatLng([nextLat, nextLng]);
        onPickRef.current(nextLat, nextLng);
      });

      mapRef.current = map;
      markerRef.current = marker;
    } catch {
      mapRef.current = null;
      markerRef.current = null;
      queueMicrotask(() => setMapFailed(true));
    }

    return () => {
      markerRef.current = null;
      mapRef.current = null;
      if (map) {
        try {
          map.remove();
        } catch {
          // Ignore teardown errors from partial map init in constrained environments.
        }
      }
    };
    // Initialize the map once per sheet mount; coordinate sync runs in the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker || !hasValidCoordinates(lat, lng)) {
      return;
    }
    const nextLat = lat as number;
    const nextLng = lng as number;
    try {
      marker.setLatLng([nextLat, nextLng]);
      map.setView([nextLat, nextLng], map.getZoom(), { animate: false });
    } catch {
      // Ignore sync errors if tile pane failed to render.
    }
  }, [lat, lng]);

  const locate = async () => {
    const here = await onLocate?.();
    setLocateFailed(!here);
    if (here) onPickRef.current(Number(here.lat.toFixed(6)), Number(here.lng.toFixed(6)));
  };

  return (
    <div className="wtp-pin-picker">
      <div className="wtp-pin-map-frame" role="region" aria-label={ariaLabel}>
        {mapFailed ? (
          <div className="wtp-pin-map-fallback" role="status">
            <Icon name="map" size={24} />
            <span>{fallbackLabel}</span>
          </div>
        ) : (
          <div ref={containerRef} className="wtp-pin-map-canvas" />
        )}
      </div>
      {onLocate && !mapFailed ? (
        <Button variant="secondary" fullWidth icon={<Icon name="locate" />} onClick={() => void locate()}>
          {locateLabel}
        </Button>
      ) : null}
      <p className="wtp-pin-hint" role="status">
        {locateFailed ? locateFailedLabel : hint}
      </p>
    </div>
  );
}
