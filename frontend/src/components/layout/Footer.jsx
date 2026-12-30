import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';

export function Footer() {
  return (
    <footer className="mt-auto border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 py-8 text-sm text-slate-500 sm:flex-row sm:items-center sm:px-6 lg:px-8">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-900 text-white">
            <ShieldAlert className="h-4 w-4" />
          </span>
          <span className="font-semibold text-slate-800">HazardAlert</span>
          <span className="text-slate-400">· Smart Road Hazard Prioritization</span>
        </div>
        <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-slate-600">
          <Link to="/map" className="hover:text-slate-900">
            Interactive Map
          </Link>
          <Link to="/report" className="hover:text-slate-900">
            Report Hazard
          </Link>
          <Link to="/dashboard" className="hover:text-slate-900">
            Citizen Feed
          </Link>
          <span className="text-slate-400">Built on the MERN Stack</span>
        </div>
      </div>
    </footer>
  );
}
