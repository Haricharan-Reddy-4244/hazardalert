import React, { useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import L from 'leaflet';
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { DEFAULT_CENTER, CATEGORY_LABEL_MAP, STATUS_LABEL_MAP } from '../../utils/constants';
import { getPriorityStyle } from '../../utils/priority';

function createPriorityIcon(band, score) {
  const { hex } = getPriorityStyle(band);
  return L.divIcon({
    className: '',
    html: `<div class="hazard-marker-pin" style="width:32px;height:32px;background:${hex};">${
      typeof score === 'number' ? score : '!'
    }</div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -16]
  });
}

const pickerIcon = L.divIcon({
  className: '',
  html: `<div class="hazard-marker-pin" style="width:28px;height:28px;background:#0f172a;">+</div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14]
});

const makeEndpointIcon = (label, bg) =>
  L.divIcon({
    className: '',
    html: `<div class="hazard-marker-pin" style="width:30px;height:30px;background:${bg};font-size:12px;">${label}</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15]
  });

const startIcon = makeEndpointIcon('A', '#0f172a');
const endIcon = makeEndpointIcon('B', '#2563eb');

function LocationClickHandler({ onSelect }) {
  useMapEvents({
    click(event) {
      if (onSelect) {
        onSelect({
          lat: Number(event.latlng.lat.toFixed(6)),
          lng: Number(event.latlng.lng.toFixed(6))
        });
      }
    }
  });
  return null;
}

function MapViewportUpdater({ center }) {
  const map = useMap();
  useEffect(() => {
    if (
      center &&
      typeof center.lat === 'number' &&
      typeof center.lng === 'number' &&
      Number.isFinite(center.lat) &&
      Number.isFinite(center.lng)
    ) {
      map.setView([center.lat, center.lng], map.getZoom(), { animate: true });
    }
  }, [map, center?.lat, center?.lng]);
  return null;
}

export function HazardMapView({
  hazards = [],
  center = DEFAULT_CENTER,
  zoom = 12,
  heightClass = 'h-[520px]',
  pickerMode = false,
  selectedPosition = null,
  onPickLocation = null,
  corridorMode = false,
  corridorPoints = [],
  corridorColor = '#2563eb',
  onCorridorPick = null
}) {
  const icons = useMemo(() => {
    const cache = new Map();
    return (band, score) => {
      const key = `${band}_${score}`;
      if (!cache.has(key)) cache.set(key, createPriorityIcon(band, score));
      return cache.get(key);
    };
  }, []);

  return (
    <div className={`overflow-hidden rounded-xl border border-slate-200 bg-slate-100 ${heightClass}`}>
      <MapContainer
        center={[center.lat, center.lng]}
        zoom={zoom}
        className="h-full w-full"
        scrollWheelZoom
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {pickerMode && <MapViewportUpdater center={center} />}
        {pickerMode && <LocationClickHandler onSelect={onPickLocation} />}
        {corridorMode && <LocationClickHandler onSelect={onCorridorPick} />}

        {corridorPoints.length === 2 && (
          <Polyline
            positions={corridorPoints.map((p) => [p.lat, p.lng])}
            pathOptions={{ color: corridorColor, weight: 5, opacity: 0.85, dashArray: '8 6' }}
          />
        )}
        {corridorPoints[0] && (
          <Marker position={[corridorPoints[0].lat, corridorPoints[0].lng]} icon={startIcon}>
            <Popup>
              <span className="text-xs font-bold">Start point (A)</span>
            </Popup>
          </Marker>
        )}
        {corridorPoints[1] && (
          <Marker position={[corridorPoints[1].lat, corridorPoints[1].lng]} icon={endIcon}>
            <Popup>
              <span className="text-xs font-bold">Destination (B)</span>
            </Popup>
          </Marker>
        )}

        {pickerMode && selectedPosition && (
          <Marker position={[selectedPosition.lat, selectedPosition.lng]} icon={pickerIcon}>
            <Popup>
              <div className="text-xs">
                <p className="font-bold text-slate-900">Selected hazard location</p>
                <p className="mt-0.5 font-mono text-slate-600">
                  {selectedPosition.lat.toFixed(5)}, {selectedPosition.lng.toFixed(5)}
                </p>
              </div>
            </Popup>
          </Marker>
        )}

        {!pickerMode &&
          hazards.map((hazard) => {
            if (typeof hazard.latitude !== 'number' || typeof hazard.longitude !== 'number') {
              return null;
            }
            return (
              <Marker
                key={hazard.id}
                position={[hazard.latitude, hazard.longitude]}
                icon={icons(hazard.priorityBand, hazard.priorityScore)}
              >
                <Popup>
                  <div className="min-w-[200px] p-0.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                      <span style={{ color: getPriorityStyle(hazard.priorityBand).hex }}>
                        {hazard.priorityBand} · {hazard.priorityScore}/100
                      </span>
                      <span className="text-slate-500">
                        {STATUS_LABEL_MAP[hazard.status] || hazard.status}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-bold text-slate-900">{hazard.title}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {CATEGORY_LABEL_MAP[hazard.category] || hazard.category}
                      {hazard.address ? ` · ${hazard.address}` : ''}
                    </p>
                    <Link
                      to={`/hazards/${hazard.id}`}
                      className="mt-2.5 inline-block text-xs font-semibold text-signal-600 hover:underline"
                    >
                      View details &amp; verify →
                    </Link>
                  </div>
                </Popup>
              </Marker>
            );
          })}
      </MapContainer>
    </div>
  );
}
