import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  MapPin,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Users,
  Clock
} from 'lucide-react';
import { hazardApi } from '../api/hazardApi';
import { useAuth } from '../context/AuthContext';

export function LandingPage() {
  const { isAuthenticated } = useAuth();
  const [stats, setStats] = useState(null);

  useEffect(() => {
    hazardApi
      .publicStats()
      .then((res) => setStats(res.stats))
      .catch(() => setStats(null));
  }, []);

  const workflow = [
    { step: '01', title: 'Report', desc: 'Log hazard category, severity, coordinates, and optional photo proof.' },
    { step: '02', title: 'Verify', desc: 'Nearby citizens confirm or dispute reports — one vote per account.' },
    { step: '03', title: 'Prioritize', desc: 'Transparent 0–100 score ranks hazards using severity, votes, age, and context.' },
    { step: '04', title: 'Resolve', desc: 'Admins validate transitions and record a timestamped resolution audit log.' }
  ];

  const factors = [
    { label: 'Reported Severity', weight: '40 pts', desc: 'Critical, high, medium, or low risk level assigned at intake.' },
    { label: 'Community Verification', weight: '25 pts', desc: 'Net confirmations vs disputes plus a verified-status bonus.' },
    { label: 'Hazard Age', weight: '20 pts', desc: 'Active reports accrue +2 pts/day (capped at 10 days; pauses when closed).' },
    { label: 'Location Vulnerability', weight: '15 pts', desc: 'Bonus when within 300m of a school or hospital in the curated Hyderabad dataset.' }
  ];

  return (
    <div>
      {/* Hero */}
      <section className="border-b border-slate-200 bg-slate-900 text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-700 bg-slate-800 px-3 py-1 text-xs font-semibold text-signal-100">
              <ShieldAlert className="h-3.5 w-3.5 text-signal-500" />
              Civic Road Safety &amp; Prioritization Platform
            </div>

            <h1 className="mt-6 text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              Turn scattered road hazard reports into{' '}
              <span className="text-signal-500">ranked, verifiable action</span>.
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
              HazardAlert helps citizens report potholes, open manholes, waterlogging, and traffic
              dangers with map coordinates, verify each other&apos;s submissions, and equip municipal
              teams with an explainable priority queue.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to={isAuthenticated ? '/report' : '/register'} className="btn-accent px-5 py-3">
                {isAuthenticated ? 'Report a Hazard' : 'Get Started Free'}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/map"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-600 bg-slate-800/60 px-5 py-3 text-sm font-semibold text-white transition hover:border-slate-400 hover:bg-slate-800"
              >
                <MapPin className="h-4 w-4 text-signal-500" />
                Explore Live Map
              </Link>
            </div>
          </div>

          {/* Live Summary Panel */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-slate-700/80 bg-slate-800/60 p-6 backdrop-blur">
              <div className="flex items-center justify-between border-b border-slate-700 pb-4">
                <span className="text-sm font-bold text-white">Live Database Snapshot</span>
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                  MongoDB
                </span>
              </div>

              {stats ? (
                <div className="mt-5 grid grid-cols-2 gap-4">
                  <StatTile label="Total Reports" value={stats.total} />
                  <StatTile label="Active Hazards" value={stats.active} accent="text-orange-300" />
                  <StatTile label="Critical Open" value={stats.critical} accent="text-red-300" />
                  <StatTile
                    label="Resolution Rate"
                    value={`${stats.resolutionRate}%`}
                    accent="text-emerald-300"
                  />
                </div>
              ) : (
                <p className="mt-6 text-sm text-slate-400">
                  Live report counts appear once the API server is connected to MongoDB.
                </p>
              )}

              <p className="mt-5 text-[11px] leading-relaxed text-slate-400">
                All figures above are queried directly from the backend database — never hardcoded
                or mocked.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Workflow */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            End-to-end accountability workflow
          </h2>
          <p className="mt-2 text-sm text-slate-600 sm:text-base">
            Every status transition is validated server-side and recorded in a timestamped history
            log.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {workflow.map((item) => (
            <div key={item.step} className="card p-5">
              <span className="font-mono text-xs font-semibold text-signal-600">
                STEP {item.step}
              </span>
              <h3 className="mt-2 text-base font-bold text-slate-900">{item.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Explainable Priority Formula */}
      <section className="border-y border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-signal-600">
                <Scale className="h-4 w-4" />
                Explainable Scoring Engine
              </div>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                No black-box rankings. Every point is documented.
              </h2>
            </div>
            <span className="font-mono text-xs font-semibold text-slate-500">
              Total Score = 0 to 100 pts
            </span>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-2">
            {factors.map((f) => (
              <div key={f.label} className="rounded-xl border border-slate-200 bg-slate-50 p-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">{f.label}</h3>
                  <span className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-xs font-semibold text-white">
                    {f.weight}
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-600">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Capabilities */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-3">
          <FeatureBox
            icon={Users}
            title="Duplicate-Proof Verification"
            desc="One confirm or dispute vote per user per hazard, enforced by a MongoDB unique compound index. Self-voting on your own report is blocked server-side."
          />
          <FeatureBox
            icon={ShieldCheck}
            title="Role-Based Access Control"
            desc="JWT authentication with bcrypt password hashing. Public registration always assigns citizen permissions; triage endpoints enforce admin authorization."
          />
          <FeatureBox
            icon={Clock}
            title="Real-Time Proximity Alerts"
            desc="Socket.IO 3×3 grid rooms (~1.1 km cells) notify connected users near a newly submitted hazard without leaking personal data."
          />
        </div>
      </section>
    </div>
  );
}

function StatTile({ label, value, accent = 'text-white' }) {
  return (
    <div className="rounded-xl border border-slate-700 bg-slate-900/60 p-4">
      <p className="text-xs font-medium text-slate-400">{label}</p>
      <p className={`mt-1.5 font-mono text-2xl font-bold ${accent}`}>{value}</p>
    </div>
  );
}

function FeatureBox({ icon: Icon, title, desc }) {
  return (
    <div className="card p-6">
      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-signal-50 text-signal-600">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="mt-4 text-base font-bold text-slate-900">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-slate-600">{desc}</p>
      <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
        <CheckCircle2 className="h-3.5 w-3.5" />
        Enforced server-side
      </div>
    </div>
  );
}
