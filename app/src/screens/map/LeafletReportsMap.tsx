import { useEffect, useRef, useState, type ReactElement } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Translator } from '../../i18n/index.ts';
import { Icon, lampStateUris } from '../../ui/index.ts';
import { creditLeaflet } from './attribution.ts';
import { DEFAULT_PUBLIC_MAP_CENTER, buildBboxString, type PublicReport } from './publicReports.ts';

const OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTRIBUTION = '&copy; OpenStreetMap contributors';
const STREET_ZOOM = 15;

export interface LeafletReportsMapProps {
  t: Translator;
  reports: readonly PublicReport[];
  selectedReportId?: string | null;
  onSelectReport?: (reportId: string) => void;
  onBoundsChange?: (bbox: string) => void;
  /** Where the walker is. A new object moves the map there. */
  center?: { readonly lat: number; readonly lng: number } | null;
  /** Shows the "Center on me" button. */
  onLocate?: () => void;
}

function createLampIcon(status: PublicReport['status'], selected: boolean): L.DivIcon {
  const uri = status === 'FIXED' ? lampStateUris.dark : lampStateUris.glow;
  const classes = [
    'wtp-lamp-marker-inner',
    status === 'FIXED' ? 'wtp-lamp-marker-inner--fixed' : 'wtp-lamp-marker-inner--confirmed',
    selected ? 'wtp-lamp-marker-inner--selected' : '',
  ]
    .filter(Boolean)
    .join(' ');
  const img = `<img src="${uri}" alt="" class="wtp-lamp-marker-img" draggable="false" />`;
  return L.divIcon({
    className: 'wtp-lamp-marker',
    html: `<div class="${classes}">${img}</div>`,
    iconSize: [42, 50],
    iconAnchor: [21, 46],
  });
}

export function LeafletReportsMap({
  t,
  reports,
  selectedReportId = null,
  onSelectReport,
  onBoundsChange,
  center = null,
  onLocate,
}: LeafletReportsMapProps): ReactElement {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelectReport);
  const onBoundsRef = useRef(onBoundsChange);
  const hasFitted = useRef(false);
  const centredOn = useRef<string | null>(null);
  const [mapFailed, setMapFailed] = useState(false);

  useEffect(() => {
    onSelectRef.current = onSelectReport;
  }, [onSelectReport]);

  useEffect(() => {
    onBoundsRef.current = onBoundsChange;
  }, [onBoundsChange]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    let map: L.Map | null = null;
    try {
      map = L.map(container, {
        center: [DEFAULT_PUBLIC_MAP_CENTER.lat, DEFAULT_PUBLIC_MAP_CENTER.lng],
        zoom: 13,
        attributionControl: true,
        zoomControl: false,
      });

      L.tileLayer(OSM_TILE_URL, {
        maxZoom: 19,
        attribution: OSM_ATTRIBUTION,
      }).addTo(map);

      creditLeaflet(map);

      const group = L.layerGroup().addTo(map);
      mapRef.current = map;
      layerRef.current = group;

      map.on('moveend', () => {
        if (!map || !onBoundsRef.current) {
          return;
        }
        try {
          onBoundsRef.current(buildBboxString(map.getBounds()));
        } catch {
          // Ignore bounds errors before layout completes.
        }
      });
    } catch {
      mapRef.current = null;
      layerRef.current = null;
      queueMicrotask(() => setMapFailed(true));
    }

    return () => {
      layerRef.current = null;
      mapRef.current = null;
      hasFitted.current = false;
      centredOn.current = null;
      if (map) {
        try {
          map.remove();
        } catch {
          // Ignore teardown errors when Leaflet init failed partway.
        }
      }
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) {
      return;
    }

    try {
      layer.clearLayers();
      for (const report of reports) {
        const marker = L.marker([report.lat, report.lng], {
          icon: createLampIcon(report.status, report.id === selectedReportId),
          title: t('map.reportType', { type: t(`clues.problemTypeLabel.${report.type}`) }),
        });
        marker.on('click', () => {
          onSelectRef.current?.(report.id);
        });
        marker.addTo(layer);
      }

      // Move the view only for a new selection or the first reports, so panning never snaps back.
      if (!selectedReportId) {
        centredOn.current = null;
      } else if (centredOn.current !== selectedReportId) {
        const target = reports.find((item) => item.id === selectedReportId);
        if (target) {
          centredOn.current = selectedReportId;
          hasFitted.current = true;
          map.setView([target.lat, target.lng], Math.max(map.getZoom(), 15), { animate: false });
          return;
        }
      }

      if (hasFitted.current || reports.length === 0) {
        return;
      }
      hasFitted.current = true;
      // The server lists the newest first. Reports can be in different cities, so fitting them all would show no street.
      map.setView([reports[0].lat, reports[0].lng], STREET_ZOOM, { animate: false });
    } catch {
      queueMicrotask(() => setMapFailed(true));
    }
  }, [reports, selectedReportId, t]);

  // Declared after the effect above, so the walker's own area wins over the newest report.
  useEffect(() => {
    if (!center || !mapRef.current) return;
    hasFitted.current = true;
    try {
      mapRef.current.setView([center.lat, center.lng], STREET_ZOOM, { animate: false });
    } catch {
      queueMicrotask(() => setMapFailed(true));
    }
  }, [center]);

  const handleZoomIn = (): void => {
    try {
      mapRef.current?.zoomIn();
    } catch {
      // Ignore zoom errors if map failed.
    }
  };

  const handleZoomOut = (): void => {
    try {
      mapRef.current?.zoomOut();
    } catch {
      // Ignore zoom errors if map failed.
    }
  };

  return (
    <div className="wtp-map-stage" role="region" aria-label={t('map.title')}>
      <div className="wtp-map-legend" aria-hidden="true">
        <span className="wtp-map-legend-item">
          <span className="wtp-map-legend-dot wtp-map-legend-dot--confirmed" />
          <span>{t('map.legendConfirmed')}</span>
        </span>
        <span className="wtp-map-legend-item">
          <span className="wtp-map-legend-dot wtp-map-legend-dot--fixed" />
          <span>{t('map.legendFixed')}</span>
        </span>
      </div>

      {mapFailed ? (
        <div className="wtp-map-fallback" role="status">
          <Icon name="map" size={32} />
          <p className="wtp-map-fallback-title">{t('map.title')}</p>
          <p className="wtp-map-fallback-body">{t('map.subtitle')}</p>
        </div>
      ) : (
        <>
          <div ref={containerRef} className="wtp-map-canvas" />
          <div className="wtp-map-controls">
            {onLocate ? (
              <button
                type="button"
                className="wtp-map-ctrl-btn"
                aria-label={t('map.locateMeAction')}
                onClick={onLocate}
              >
                <Icon name="locate" size={24} />
              </button>
            ) : null}
            <button type="button" className="wtp-map-ctrl-btn" aria-label={t('map.zoomIn')} onClick={handleZoomIn}>
              +
            </button>
            <button type="button" className="wtp-map-ctrl-btn" aria-label={t('map.zoomOut')} onClick={handleZoomOut}>
              −
            </button>
          </div>
        </>
      )}
    </div>
  );
}
