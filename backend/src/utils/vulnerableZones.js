'use strict';

const { haversineKm, isValidCoordinates } = require('./geo');

/**
 * Curated subset of well-known Hyderabad schools and hospitals carried over
 * from the legacy HazardAlert repository.
 *
 * IMPORTANT TRANSPARENCY NOTE:
 * This is a static curated reference dataset (NOT a live municipal or OSM feed).
 * API responses explicitly label any match with `source: 'curated_hyderabad_reference'`
 * and `isLiveVerified: false` so users and reviewers know the exact data provenance.
 */
const CURATED_VULNERABLE_PLACES = [
  // Schools
  { name: "St. Ann's High School", type: 'school', lat: 17.4449, lng: 78.4987 },
  { name: 'Delhi Public School Secunderabad', type: 'school', lat: 17.4563, lng: 78.5184 },
  { name: 'Hyderabad Public School', type: 'school', lat: 17.4188, lng: 78.4477 },
  { name: 'Vidyaranya High School', type: 'school', lat: 17.4351, lng: 78.3934 },
  { name: 'Kendriya Vidyalaya Begumpet', type: 'school', lat: 17.4442, lng: 78.467 },
  { name: 'Johnson Grammar School', type: 'school', lat: 17.4509, lng: 78.3891 },
  { name: 'Silver Oaks International School', type: 'school', lat: 17.4601, lng: 78.3578 },
  { name: 'Krishnaveni Talent School', type: 'school', lat: 17.4375, lng: 78.4483 },
  { name: 'Bhashyam High School', type: 'school', lat: 17.3939, lng: 78.4373 },
  { name: 'Narayana E-Techno School', type: 'school', lat: 17.4049, lng: 78.5594 },
  { name: 'St. Patrick High School', type: 'school', lat: 17.4399, lng: 78.4983 },
  { name: 'Oakridge International School', type: 'school', lat: 17.4968, lng: 78.3542 },
  { name: 'Chirec Public School', type: 'school', lat: 17.4126, lng: 78.4378 },
  { name: 'Trinity Lyceum School', type: 'school', lat: 17.3472, lng: 78.5478 },
  // Hospitals
  { name: "Nizam's Institute of Medical Sciences", type: 'hospital', lat: 17.4032, lng: 78.4667 },
  { name: 'Gandhi Hospital', type: 'hospital', lat: 17.4372, lng: 78.4999 },
  { name: 'Apollo Hospital Jubilee Hills', type: 'hospital', lat: 17.4279, lng: 78.4087 },
  { name: 'Yashoda Hospital Secunderabad', type: 'hospital', lat: 17.4437, lng: 78.5065 },
  { name: 'Care Hospital Banjara Hills', type: 'hospital', lat: 17.4123, lng: 78.4443 },
  { name: 'Kamineni Hospital LB Nagar', type: 'hospital', lat: 17.3472, lng: 78.5478 },
  { name: 'Osmania General Hospital', type: 'hospital', lat: 17.3831, lng: 78.4836 },
  { name: 'Government ENT Hospital', type: 'hospital', lat: 17.3892, lng: 78.4866 },
  { name: "Rainbow Children's Hospital", type: 'hospital', lat: 17.4201, lng: 78.4367 },
  { name: 'Sunshine Hospitals', type: 'hospital', lat: 17.451, lng: 78.4286 },
  { name: 'Fernandez Hospital', type: 'hospital', lat: 17.4375, lng: 78.4738 },
  { name: 'Medicover Hospital Hitec City', type: 'hospital', lat: 17.449, lng: 78.3802 },
  { name: 'Citizens Specialty Hospital', type: 'hospital', lat: 17.4601, lng: 78.3578 }
];

const DEFAULT_VULNERABILITY_RADIUS_METERS = 300;
const HYD_BOUNDS = { minLat: 17.15, maxLat: 17.65, minLng: 78.15, maxLng: 78.75 };

function isWithinHyderabadReferenceArea(lat, lng) {
  return (
    isValidCoordinates(lat, lng) &&
    lat >= HYD_BOUNDS.minLat &&
    lat <= HYD_BOUNDS.maxLat &&
    lng >= HYD_BOUNDS.minLng &&
    lng <= HYD_BOUNDS.maxLng
  );
}

/**
 * Evaluates whether coordinates fall near a school or hospital in the curated
 * Hyderabad reference dataset. Outside Hyderabad bounds, returns `not_covered`
 * honestly rather than falsely claiming no school/hospital exists nearby.
 */
function findNearbyVulnerableZone(lat, lng, radiusMeters = DEFAULT_VULNERABILITY_RADIUS_METERS) {
  if (!isValidCoordinates(lat, lng)) {
    return {
      status: 'invalid_coordinates',
      matched: false,
      place: null,
      distanceMeters: null,
      source: 'curated_hyderabad_reference',
      isLiveVerified: false
    };
  }

  if (!isWithinHyderabadReferenceArea(lat, lng)) {
    return {
      status: 'not_covered',
      matched: false,
      place: null,
      distanceMeters: null,
      source: 'curated_hyderabad_reference',
      isLiveVerified: false
    };
  }

  let closest = null;
  for (const place of CURATED_VULNERABLE_PLACES) {
    const km = haversineKm(lat, lng, place.lat, place.lng);
    if (km === null) continue;
    const distanceMeters = Math.round(km * 1000);
    if (distanceMeters <= radiusMeters && (!closest || distanceMeters < closest.distanceMeters)) {
      closest = { place, distanceMeters };
    }
  }

  if (!closest) {
    return {
      status: 'none_nearby',
      matched: false,
      place: null,
      distanceMeters: null,
      source: 'curated_hyderabad_reference',
      isLiveVerified: false
    };
  }

  return {
    status: 'matched',
    matched: true,
    place: {
      name: closest.place.name,
      type: closest.place.type
    },
    distanceMeters: closest.distanceMeters,
    source: 'curated_hyderabad_reference',
    isLiveVerified: false
  };
}

module.exports = {
  CURATED_VULNERABLE_PLACES,
  DEFAULT_VULNERABILITY_RADIUS_METERS,
  isWithinHyderabadReferenceArea,
  findNearbyVulnerableZone
};
