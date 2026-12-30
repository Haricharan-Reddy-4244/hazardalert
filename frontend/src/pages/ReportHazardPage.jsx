import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Crosshair, ImagePlus, MapPin, Send, Trash2 } from 'lucide-react';
import { hazardApi } from '../api/hazardApi';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { HazardMapView } from '../components/map/HazardMapView';
import { ErrorBanner, LoadingState } from '../components/ui/States';
import {
  CITIZEN_EDITABLE_STATUSES,
  DEFAULT_CENTER,
  HAZARD_CATEGORIES,
  SEVERITY_OPTIONS
} from '../utils/constants';
import { extractApiError, resolveImageUrl } from '../utils/formatters';

export function ReportHazardPage({ mode = 'create' }) {
  const { id } = useParams();
  const isEdit = mode === 'edit' && Boolean(id);
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();
  const { showToast } = useToast();

  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'pothole',
    severity: 'medium',
    address: '',
    latitude: DEFAULT_CENTER.lat,
    longitude: DEFAULT_CENTER.lng
  });
  const [imageFile, setImageFile] = useState(null);
  const [existingImageUrl, setExistingImageUrl] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [removeImage, setRemoveImage] = useState(false);

  const [nearbyWarnings, setNearbyWarnings] = useState([]);
  const [loadingInitial, setLoadingInitial] = useState(isEdit);
  const [editBlockedReason, setEditBlockedReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isEdit) return;
    hazardApi
      .getById(id)
      .then((res) => {
        const h = res.hazard;
        const isOwner = user && h.reportedBy?.id === user.id;
        if (!isAdmin && !isOwner) {
          setEditBlockedReason('You can only edit your own hazard reports.');
          return;
        }
        if (!isAdmin && !CITIZEN_EDITABLE_STATUSES.includes(h.status)) {
          setEditBlockedReason(
            `This report is currently "${h.status.replace(/_/g, ' ')}" and can no longer be edited.`
          );
          return;
        }
        setEditBlockedReason('');
        setForm({
          title: h.title || '',
          description: h.description || '',
          category: h.category || 'pothole',
          severity: h.severity || 'medium',
          address: h.address || '',
          latitude: h.latitude ?? DEFAULT_CENTER.lat,
          longitude: h.longitude ?? DEFAULT_CENTER.lng
        });
        setExistingImageUrl(h.imageUrl || null);
      })
      .catch((err) => setError(extractApiError(err, 'Failed to load hazard for editing.')))
      .finally(() => setLoadingInitial(false));
  }, [id, isEdit, user, isAdmin]);

  // Duplicate proximity check (only in create mode)
  useEffect(() => {
    if (isEdit) return;
    const lat = Number(form.latitude);
    const lng = Number(form.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

    const timer = window.setTimeout(() => {
      hazardApi
        .nearby({ lat, lng, radiusKm: 0.25 })
        .then((res) => setNearbyWarnings(res.hazards || []))
        .catch(() => setNearbyWarnings([]));
    }, 500);

    return () => window.clearTimeout(timer);
  }, [form.latitude, form.longitude, isEdit]);

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Only JPEG, PNG, and WebP images are supported.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Image must be 5 MB or smaller.');
      return;
    }
    setError('');
    setImageFile(file);
    setRemoveImage(false);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((prev) => ({
          ...prev,
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6))
        }));
        showToast('Location updated from GPS.', 'success');
      },
      () => setError('Could not read your GPS position. Click on the map instead.')
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const lat = Number(form.latitude);
    const lng = Number(form.longitude);

    if (form.title.trim().length < 4) {
      setError('Title must be at least 4 characters.');
      return;
    }
    if (form.description.trim().length < 10) {
      setError('Please describe the hazard in at least 10 characters.');
      return;
    }
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      setError('Enter valid coordinates (latitude -90..90, longitude -180..180).');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        category: form.category,
        severity: form.severity,
        address: form.address.trim(),
        latitude: lat,
        longitude: lng
      };
      if (imageFile) payload.image = imageFile;
      if (isEdit && removeImage) payload.removeImage = true;

      const data = isEdit
        ? await hazardApi.update(id, payload)
        : await hazardApi.create(payload);

      showToast(
        isEdit ? 'Hazard report updated.' : 'Hazard reported and scored!',
        'success'
      );
      navigate(`/hazards/${data.hazard.id}`);
    } catch (err) {
      setError(extractApiError(err, 'Failed to save hazard report.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingInitial) {
    return <LoadingState label="Loading hazard report..." />;
  }

  if (editBlockedReason) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <ErrorBanner message={editBlockedReason} />
        <Link to={`/hazards/${id}`} className="btn-secondary mt-4">
          <ArrowLeft className="h-4 w-4" />
          Back to hazard details
        </Link>
      </div>
    );
  }

  const displayedImage = previewUrl || (!removeImage ? resolveImageUrl(existingImageUrl) : null);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        to={isEdit ? `/hazards/${id}` : '/dashboard'}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back
      </Link>

      <div className="mt-4">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
          {isEdit ? 'Edit Hazard Report' : 'Report a Road Hazard'}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Pin the exact location on the map so responders and nearby citizens can verify quickly.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 grid gap-6 lg:grid-cols-12" noValidate>
        <div className="space-y-5 lg:col-span-7">
          <div className="card space-y-4 p-6">
            <div>
              <label htmlFor="hz-title" className="mb-1.5 block text-sm font-semibold text-slate-700">
                Hazard title
              </label>
              <input
                id="hz-title"
                type="text"
                maxLength={140}
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g., Open manhole beside Gandhi Hospital gate"
                className="input-field"
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="hz-category"
                  className="mb-1.5 block text-sm font-semibold text-slate-700"
                >
                  Category
                </label>
                <select
                  id="hz-category"
                  value={form.category}
                  onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                  className="input-field"
                >
                  {HAZARD_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="hz-severity"
                  className="mb-1.5 block text-sm font-semibold text-slate-700"
                >
                  Severity
                </label>
                <select
                  id="hz-severity"
                  value={form.severity}
                  onChange={(e) => setForm((p) => ({ ...p, severity: e.target.value }))}
                  className="input-field"
                >
                  {SEVERITY_OPTIONS.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-slate-500">
                  {SEVERITY_OPTIONS.find((s) => s.value === form.severity)?.hint}
                </p>
              </div>
            </div>

            <div>
              <label htmlFor="hz-desc" className="mb-1.5 block text-sm font-semibold text-slate-700">
                Description
              </label>
              <textarea
                id="hz-desc"
                rows={4}
                maxLength={1500}
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Describe size, lane impact, visibility issues, or immediate dangers..."
                className="input-field"
                required
              />
              <p className="mt-1 text-right text-[11px] text-slate-400">
                {form.description.length} / 1500
              </p>
            </div>

            <div>
              <label
                htmlFor="hz-address"
                className="mb-1.5 block text-sm font-semibold text-slate-700"
              >
                Landmark / street address
              </label>
              <input
                id="hz-address"
                type="text"
                maxLength={250}
                value={form.address}
                onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                placeholder="e.g., Ameerpet Metro Junction, Hyderabad"
                className="input-field"
              />
            </div>

            {/* Optional Image Upload */}
            <div>
              <span className="mb-1.5 block text-sm font-semibold text-slate-700">
                Supporting photo <span className="font-normal text-slate-400">(optional, max 5 MB)</span>
              </span>

              {displayedImage ? (
                <div className="relative overflow-hidden rounded-xl border border-slate-200">
                  <img
                    src={displayedImage}
                    alt="Selected hazard preview"
                    className="h-48 w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setImageFile(null);
                      setPreviewUrl(null);
                      setRemoveImage(true);
                    }}
                    className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-lg bg-slate-900/80 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                </div>
              ) : (
                <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-7 text-center transition hover:border-signal-500 hover:bg-orange-50/40">
                  <ImagePlus className="h-6 w-6 text-slate-400" />
                  <span className="text-sm font-medium text-slate-700">
                    Click to upload JPEG, PNG, or WebP
                  </span>
                  <span className="text-xs text-slate-400">
                    Validated server-side by MIME type and binary header
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImageChange}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </div>

          <button type="submit" disabled={submitting} className="btn-accent w-full py-3">
            <Send className="h-4 w-4" />
            {submitting
              ? 'Saving report...'
              : isEdit
                ? 'Save Changes'
                : 'Submit Hazard Report'}
          </button>
        </div>

        {/* Map Picker Column */}
        <div className="space-y-4 lg:col-span-5">
          <div className="card p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-signal-600" />
                <h2 className="text-sm font-bold text-slate-900">Pin Location</h2>
              </div>
              <button
                type="button"
                onClick={handleUseMyLocation}
                className="inline-flex items-center gap-1 text-xs font-semibold text-signal-600 hover:underline"
              >
                <Crosshair className="h-3.5 w-3.5" />
                Use my GPS
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Click anywhere on the map to move the hazard pin.
            </p>

            <div className="mt-3">
              <HazardMapView
                pickerMode
                center={{ lat: Number(form.latitude) || DEFAULT_CENTER.lat, lng: Number(form.longitude) || DEFAULT_CENTER.lng }}
                zoom={13}
                heightClass="h-72"
                selectedPosition={{
                  lat: Number(form.latitude) || DEFAULT_CENTER.lat,
                  lng: Number(form.longitude) || DEFAULT_CENTER.lng
                }}
                onPickLocation={(pos) =>
                  setForm((prev) => ({ ...prev, latitude: pos.lat, longitude: pos.lng }))
                }
              />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="hz-lat" className="mb-1 block text-xs font-semibold text-slate-600">
                  Latitude
                </label>
                <input
                  id="hz-lat"
                  type="number"
                  step="any"
                  value={form.latitude}
                  onChange={(e) => setForm((p) => ({ ...p, latitude: e.target.value }))}
                  className="input-field font-mono text-xs"
                  required
                />
              </div>
              <div>
                <label htmlFor="hz-lng" className="mb-1 block text-xs font-semibold text-slate-600">
                  Longitude
                </label>
                <input
                  id="hz-lng"
                  type="number"
                  step="any"
                  value={form.longitude}
                  onChange={(e) => setForm((p) => ({ ...p, longitude: e.target.value }))}
                  className="input-field font-mono text-xs"
                  required
                />
              </div>
            </div>
          </div>

          {!isEdit && nearbyWarnings.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p className="text-xs font-bold text-amber-900">
                {nearbyWarnings.length} active report(s) found within 250m
              </p>
              <p className="mt-1 text-xs text-amber-800">
                Consider confirming an existing report instead of creating a duplicate:
              </p>
              <ul className="mt-2 space-y-1.5">
                {nearbyWarnings.slice(0, 3).map((n) => (
                  <li key={n.id}>
                    <Link
                      to={`/hazards/${n.id}`}
                      className="text-xs font-semibold text-amber-950 underline"
                    >
                      {n.title} ({n.distanceMeters}m away)
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </form>
    </div>
  );
}
