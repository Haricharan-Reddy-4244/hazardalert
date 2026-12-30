export const HAZARD_CATEGORIES = [
  { value: 'pothole', label: 'Pothole' },
  { value: 'waterlogging', label: 'Waterlogging' },
  { value: 'open_manhole', label: 'Open Manhole' },
  { value: 'road_damage', label: 'Road Damage' },
  { value: 'fallen_tree', label: 'Fallen Tree' },
  { value: 'accident', label: 'Accident' },
  { value: 'road_obstruction', label: 'Road Obstruction' },
  { value: 'other', label: 'Other' }
];

export const CATEGORY_LABEL_MAP = Object.fromEntries(
  HAZARD_CATEGORIES.map((c) => [c.value, c.label])
);

export const SEVERITY_OPTIONS = [
  { value: 'low', label: 'Low', hint: 'Minor inconvenience; safe with normal caution.' },
  { value: 'medium', label: 'Medium', hint: 'Moderate hazard requiring slower speeds.' },
  { value: 'high', label: 'High', hint: 'Serious risk of vehicle damage or injury.' },
  { value: 'critical', label: 'Critical', hint: 'Immediate life or severe safety threat.' }
];

export const HAZARD_STATUSES = [
  { value: 'reported', label: 'Reported' },
  { value: 'pending_verification', label: 'Pending Verification' },
  { value: 'verified', label: 'Verified' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'disputed', label: 'Disputed' },
  { value: 'rejected', label: 'Rejected' }
];

export const STATUS_LABEL_MAP = Object.fromEntries(
  HAZARD_STATUSES.map((s) => [s.value, s.label])
);

export const PRIORITY_BANDS = ['Critical', 'High', 'Medium', 'Low'];

export const SORT_OPTIONS = [
  { value: 'priority_desc', label: 'Highest Priority' },
  { value: 'newest', label: 'Newest First' },
  { value: 'oldest', label: 'Oldest First' },
  { value: 'most_confirmed', label: 'Most Confirmed' },
  { value: 'priority_asc', label: 'Lowest Priority' }
];

export const DEFAULT_CENTER = { lat: 17.4126, lng: 78.4483 }; // Hyderabad

export const CITIZEN_EDITABLE_STATUSES = ['reported', 'pending_verification', 'disputed'];
export const TERMINAL_STATUSES = ['resolved', 'rejected'];
