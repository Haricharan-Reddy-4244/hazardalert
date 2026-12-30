import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin, ThumbsUp, AlertTriangle, Clock, ArrowUpRight } from 'lucide-react';
import { PriorityBadge, StatusBadge } from '../ui/Badges';
import { CATEGORY_LABEL_MAP } from '../../utils/constants';
import { formatRelativeDate, resolveImageUrl } from '../../utils/formatters';

export function HazardCard({ hazard }) {
  const thumb = resolveImageUrl(hazard.imageUrl);

  return (
    <Link
      to={`/hazards/${hazard.id}`}
      className="card group flex h-full flex-col overflow-hidden transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-elevated"
    >
      {thumb && (
        <div className="h-36 w-full overflow-hidden bg-slate-100">
          <img
            src={thumb}
            alt={hazard.title}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
            loading="lazy"
          />
        </div>
      )}

      <div className="flex flex-1 flex-col p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <PriorityBadge band={hazard.priorityBand} score={hazard.priorityScore} />
          <StatusBadge status={hazard.status} />
        </div>

        <h3 className="mt-3 line-clamp-2 text-base font-bold text-slate-900 transition group-hover:text-signal-600">
          {hazard.title}
        </h3>

        <p className="mt-1.5 line-clamp-2 text-sm text-slate-600">{hazard.description}</p>

        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-medium text-slate-500">
          <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-700">
            {CATEGORY_LABEL_MAP[hazard.category] || hazard.category}
          </span>
          {hazard.address && (
            <span className="inline-flex min-w-0 items-center gap-1 truncate">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span className="truncate">{hazard.address}</span>
            </span>
          )}
        </div>

        <div className="mt-auto pt-4">
          <div className="flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs text-slate-500">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                <ThumbsUp className="h-3.5 w-3.5" />
                {hazard.confirmCount || 0}
              </span>
              <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                <AlertTriangle className="h-3.5 w-3.5" />
                {hazard.disputeCount || 0}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-slate-400" />
                {formatRelativeDate(hazard.createdAt)}
              </span>
            </div>
            <ArrowUpRight className="h-4 w-4 text-slate-400 transition group-hover:text-signal-500" />
          </div>
        </div>
      </div>
    </Link>
  );
}
