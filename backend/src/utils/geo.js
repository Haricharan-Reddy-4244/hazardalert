'use strict';

/**
 * Geographic utility helpers.
 * Uses the Haversine formula to compute great-circle distance in kilometers
 * between two WGS-84 latitude/longitude pairs.
 */
function isValidCoordinates(lat, lng) {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function haversineKm(lat1, lng1, lat2, lng2) {
  if (!isValidCoordinates(lat1, lng1) || !isValidCoordinates(lat2, lng2)) {
    return null;
  }
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Converts a coordinate into a ~1.1 km x 1.1 km grid cell key for Socket.IO rooms.
 */
function getGridCell(lat, lng, cellSize = 0.01) {
  const latIdx = Math.floor(lat / cellSize);
  const lngIdx = Math.floor(lng / cellSize);
  return { latIdx, lngIdx, key: `zone_${latIdx}_${lngIdx}` };
}

/**
 * Returns the 3x3 neighborhood of grid rooms surrounding a coordinate so users
 * near cell boundaries still receive alerts for adjacent hazards.
 */
function getSurroundingGridRooms(lat, lng, cellSize = 0.01) {
  if (!isValidCoordinates(lat, lng)) return [];
  const { latIdx, lngIdx } = getGridCell(lat, lng, cellSize);
  const rooms = [];
  for (let dLat = -1; dLat <= 1; dLat++) {
    for (let dLng = -1; dLng <= 1; dLng++) {
      rooms.push(`zone_${latIdx + dLat}_${lngIdx + dLng}`);
    }
  }
  return rooms;
}

module.exports = {
  isValidCoordinates,
  haversineKm,
  getGridCell,
  getSurroundingGridRooms
};
