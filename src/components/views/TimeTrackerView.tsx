import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Save,
  Target,
  Trash2,
} from 'lucide-react';
import {
  TimeCategory,
  TimeSession,
  TimeTrackerData,
  TodoItem,
  WorkspaceData,
} from '../../types';
import { createId, formatShortDate, todayISO } from '../../utils';

interface TimeTrackerViewProps {
  workspace: WorkspaceData;
  timeTracker: TimeTrackerData;
  onChange: (next: TimeTrackerData) => void;
}

const CATEGORY_META: Record<
  TimeCategory,
  { label: string; color: string; softBg: string }
> = {
  reading: { label: 'Reading & Lit', color: '#4C6882', softBg: '#EEF3F7' },
  writing: { label: 'Writing', color: '#557A63', softBg: '#EFF5F1' },
  experiments: { label: 'Experiments / Code', color: '#775982', softBg: '#F5F0F7' },
  meetings: { label: 'Meetings', color: '#3A7878', softBg: '#EDF6F6' },
  planning: { label: 'Planning', color: '#B47B2B', softBg: '#FBF5EA' },
  other: { label: 'Other', color: '#78716C', softBg: '#F4F3F0' },
};

const CATEGORIES: TimeCategory[] = [
  'reading',
  'writing',
  'experiments',
  'meetings',
  'planning',
  'other',
];

/**
 * Parses human-readable durations like "45m", "2h", "1.5h", "1h 30m", "90 min" into minutes.
 */
export function parseEstimatedMinutes(raw: string): number {
  if (!raw || !raw.trim()) return 0;
  const s = raw.toLowerCase().trim();
  let total = 0;
  let matched = false;

  const hMatch = s.match(/(\d+(?:\.\d+)?)\s*h(?:ours?|rs?)?/);
  if (hMatch) {
    total += Math.round(parseFloat(hMatch[1]) * 60);
    matched = true;
  }
  const mMatch = s.match(/(\d+(?:\.\d+)?)\s*m(?:ins?|inutes?)?/);
  if (mMatch) {
    total += Math.round(parseFloat(mMatch[1]));
    matched = true;
  }
  if (!matched) {
    const plain = parseFloat(s);
    if (!Number.isNaN(plain) && plain > 0) {
      total += Math.round(plain);
    }
  }
  return total;
}

export function formatDuration(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function formatTimerClock(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

export const TimeTrackerView: React.FC<TimeTrackerViewProps> = ({
  workspace,
  timeTracker,
  onChange,
}) => {
  // Target hours editing
  const [editingTarget, setEditingTarget] = useState(false);
  const [targetDraft, setTargetDraft] = useState(String(timeTracker.targetHours));

  // Live focus timer
  const [timerRunning, setTimerRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [timerCategory, setTimerCategory] = useState<TimeCategory>('writing');
  const [timerNote, setTimerNote] = useState('');

  // Manual log form
  const [logDate, setLogDate] = useState(todayISO());
  const [logHours, setLogHours] = useState('1');
  const [logMinutes, setLogMinutes] = useState('0');
  const [logCategory, setLogCategory] = useState<TimeCategory>('reading');
  const [logNote, setLogNote] = useState('');

  useEffect(() => {
    setTargetDraft(String(timeTracker.targetHours));
  }, [timeTracker.targetHours]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const stats = useMemo(() => {
    const totalWorkedMinutes = timeTracker.sessions.reduce((acc, s) => acc + s.minutes, 0);
    const targetMinutes = Math.max(0, Math.round(timeTracker.targetHours * 60));
    const remainingMinutes = Math.max(0, targetMinutes - totalWorkedMinutes);
    const progressPct =
      targetMinutes > 0
        ? Math.min(100, Math.round((totalWorkedMinutes / targetMinutes) * 100))
        : 0;

    // Last 7 days worked
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const sevenDayIso = sevenDaysAgo.toISOString().slice(0, 10);
    const weekWorkedMinutes = timeTracker.sessions
      .filter((s) => s.date >= sevenDayIso)
      .reduce((acc, s) => acc + s.minutes, 0);

    // Open TODOs estimated time remaining
    const openTodos = workspace.items.filter(
      (i): i is TodoItem => i.type === 'todos' && !i.completed
    );
    const openTodosMinutes = openTodos.reduce(
      (acc, t) => acc + parseEstimatedMinutes(t.estimatedTime),
      0
    );

    // Category totals
    const byCategory = new Map<TimeCategory, number>();
    for (const s of timeTracker.sessions) {
      byCategory.set(s.category, (byCategory.get(s.category) ?? 0) + s.minutes);
    }

    return {
      totalWorkedMinutes,
      targetMinutes,
      remainingMinutes,
      progressPct,
      weekWorkedMinutes,
      openTodosCount: openTodos.length,
      openTodosMinutes,
      byCategory,
    };
  }, [timeTracker, workspace.items]);

  const saveTargetHours = () => {
    const parsed = parseFloat(targetDraft);
    if (!Number.isNaN(parsed) && parsed > 0) {
      onChange({ ...timeTracker, targetHours: Math.round(parsed * 10) / 10 });
    }
    setEditingTarget(false);
  };

  const addSession = (session: Omit<TimeSession, 'id' | 'createdAt'>) => {
    if (session.minutes <= 0) return;
    const created: TimeSession = {
      ...session,
      id: createId('ts'),
      createdAt: new Date().toISOString(),
    };
    onChange({
      ...timeTracker,
      sessions: [created, ...timeTracker.sessions],
    });
  };

  const handleSaveTimerSession = () => {
    const mins = Math.max(1, Math.round(elapsedSeconds / 60));
    addSession({
      date: todayISO(),
      minutes: mins,
      category: timerCategory,
      note: timerNote.trim() || 'Focused thesis session',
    });
    setTimerRunning(false);
    setElapsedSeconds(0);
    setTimerNote('');
  };

  const handleManualLog = (e: React.FormEvent) => {
    e.preventDefault();
    const h = Math.max(0, parseFloat(logHours) || 0);
    const m = Math.max(0, parseFloat(logMinutes) || 0);
    const totalMins = Math.round(h * 60 + m);
    if (totalMins <= 0) return;

    addSession({
      date: logDate || todayISO(),
      minutes: totalMins,
      category: logCategory,
      note: logNote.trim() || `${CATEGORY_META[logCategory].label} session`,
    });
    setLogNote('');
    setLogHours('1');
    setLogMinutes('0');
  };

  const deleteSession = (id: string) => {
    onChange({
      ...timeTracker,
      sessions: timeTracker.sessions.filter((s) => s.id !== id),
    });
  };

  const sortedSessions = [...timeTracker.sessions].sort((a, b) =>
    (b.date || '').localeCompare(a.date || '')
  );

  return (
    <div className="max-w-5xl space-y-7 pb-10">
      {/* Header */}
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <p className="text-[11px] uppercase tracking-[0.08em] text-[#8A8882] mb-1">
            Thesis Time Budget & Focus Log
          </p>
          <h1 className="font-serif text-3xl font-medium tracking-[-0.015em] text-[#1A1A18]">
            Time Worked & Time To Work
          </h1>
        </div>

        {/* Editable Target Hours pill */}
        <div className="flex items-center gap-2 rounded-xl border border-[#E7E5DF] bg-white px-3.5 py-2 text-xs">
          <Target size={13} className="text-[#6E6D68]" />
          <span className="text-[#7A7872]">Total Goal:</span>
          {editingTarget ? (
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min={1}
                step="0.5"
                autoFocus
                value={targetDraft}
                onChange={(e) => setTargetDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') saveTargetHours();
                  if (e.key === 'Escape') setEditingTarget(false);
                }}
                className="w-16 rounded border border-[#1A1A18] px-1.5 py-0.5 text-xs text-[#1A1A18] focus:outline-none"
              />
              <span className="text-[#7A7872]">h</span>
              <button
                type="button"
                onClick={saveTargetHours}
                className="p-1 rounded bg-[#1A1A18] text-white"
              >
                <Check size={11} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setEditingTarget(true)}
              className="inline-flex items-center gap-1 font-semibold text-[#1A1A18] hover:opacity-75"
              title="Click to change total thesis hour goal"
            >
              <span>{timeTracker.targetHours}h</span>
              <Pencil size={11} className="text-[#9A9890]" />
            </button>
          )}
        </div>
      </div>

      {/* Main Summary Strip: Worked vs. Left to Work */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-[#D5E5DB] bg-[#EFF5F1]/60 p-5">
          <div className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#3D5E4A]">
            Time Worked
          </div>
          <div className="font-serif text-3xl font-medium text-[#1A1A18] mt-1.5 tabular-nums">
            {formatDuration(stats.totalWorkedMinutes)}
          </div>
          <div className="text-xs text-[#557A63] mt-1">
            {formatDuration(stats.weekWorkedMinutes)} logged in the last 7 days
          </div>
        </div>

        <div className="rounded-2xl border border-[#EDE0C5] bg-[#FBF5EA]/70 p-5">
          <div className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#8D5E1E]">
            Time Left To Work
          </div>
          <div className="font-serif text-3xl font-medium text-[#1A1A18] mt-1.5 tabular-nums">
            {formatDuration(stats.remainingMinutes)}
          </div>
          <div className="text-xs text-[#8D5E1E] mt-1">
            {stats.progressPct}% of {timeTracker.targetHours}h thesis goal completed
          </div>
        </div>

        <div className="rounded-2xl border border-[#E7E5DF] bg-white p-5">
          <div className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#6E6D68]">
            Open TODOs Estimate
          </div>
          <div className="font-serif text-3xl font-medium text-[#1A1A18] mt-1.5 tabular-nums">
            {formatDuration(stats.openTodosMinutes)}
          </div>
          <div className="text-xs text-[#7A7872] mt-1">
            across {stats.openTodosCount} remaining{' '}
            {stats.openTodosCount === 1 ? 'task' : 'tasks'}
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="rounded-2xl border border-[#E7E5DF] bg-white p-5 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-[#1A1A18]">Overall Thesis Time Progress</span>
          <span className="text-[#6E6D68] tabular-nums">
            {formatDuration(stats.totalWorkedMinutes)} / {timeTracker.targetHours}h (
            {stats.progressPct}%)
          </span>
        </div>
        <div className="h-2.5 rounded-full bg-[#F3F2EE] overflow-hidden">
          <div
            className="h-full rounded-full bg-[#557A63] transition-all duration-300"
            style={{ width: `${stats.progressPct}%` }}
          />
        </div>
        {/* Category breakdown pills */}
        {stats.totalWorkedMinutes > 0 && (
          <div className="flex flex-wrap gap-2 pt-2">
            {CATEGORIES.map((cat) => {
              const mins = stats.byCategory.get(cat) ?? 0;
              if (mins === 0) return null;
              const meta = CATEGORY_META[cat];
              return (
                <span
                  key={cat}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium"
                  style={{ backgroundColor: meta.softBg, color: meta.color }}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: meta.color }}
                  />
                  {meta.label}: {formatDuration(mins)}
                </span>
              );
            })}
          </div>
        )}
      </div>

      {/* Live Focus Timer + Manual Log */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Live Focus Timer */}
        <section className="rounded-2xl border border-[#E7E5DF] bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#1A1A18]">Live Session Timer</h2>
              <p className="text-xs text-[#8A8882]">Track a work session in real time</p>
            </div>
            <Clock size={15} className="text-[#6E6D68]" />
          </div>

          <div className="rounded-xl bg-[#FAF9F6] border border-[#ECEAE4] py-6 text-center">
            <div className="font-mono text-4xl font-medium tracking-tight text-[#1A1A18] tabular-nums">
              {formatTimerClock(elapsedSeconds)}
            </div>
            <div className="mt-4 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setTimerRunning((v) => !v)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[#1A1A18] text-white hover:bg-[#33332F] transition-colors"
              >
                {timerRunning ? <Pause size={13} /> : <Play size={13} />}
                <span>{timerRunning ? 'Pause' : elapsedSeconds > 0 ? 'Resume' : 'Start'}</span>
              </button>
              {elapsedSeconds > 0 && (
                <>
                  <button
                    type="button"
                    onClick={handleSaveTimerSession}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#557A63] text-white hover:bg-[#446450] transition-colors"
                  >
                    <Save size={13} />
                    <span>Log Session</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTimerRunning(false);
                      setElapsedSeconds(0);
                    }}
                    className="p-2 rounded-lg border border-[#E2E0D9] bg-white text-[#6E6D68] hover:text-[#1A1A18]"
                    title="Reset timer"
                  >
                    <RotateCcw size={13} />
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <select
              value={timerCategory}
              onChange={(e) => setTimerCategory(e.target.value as TimeCategory)}
              className="rounded-lg border border-[#E7E5DF] bg-[#FAF9F6] px-3 py-2 text-xs text-[#1A1A18] focus:outline-none focus:bg-white focus:border-[#1A1A18]"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_META[c].label}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={timerNote}
              onChange={(e) => setTimerNote(e.target.value)}
              placeholder="What are you working on?"
              className="rounded-lg border border-[#E7E5DF] bg-[#FAF9F6] px-3 py-2 text-xs text-[#1A1A18] placeholder:text-[#A3A19A] focus:outline-none focus:bg-white focus:border-[#1A1A18]"
            />
          </div>
        </section>

        {/* Manual Time Entry */}
        <form
          onSubmit={handleManualLog}
          className="rounded-2xl border border-[#E7E5DF] bg-white p-5 space-y-4"
        >
          <div>
            <h2 className="text-sm font-semibold text-[#1A1A18]">Log Time Manually</h2>
            <p className="text-xs text-[#8A8882]">Add completed study, writing, or lab hours</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-[#7A7872] mb-1">Date</label>
              <input
                type="date"
                value={logDate}
                onChange={(e) => setLogDate(e.target.value)}
                className="w-full rounded-lg border border-[#E7E5DF] bg-[#FAF9F6] px-3 py-2 text-xs text-[#1A1A18] focus:outline-none focus:bg-white focus:border-[#1A1A18]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#7A7872] mb-1">
                Category
              </label>
              <select
                value={logCategory}
                onChange={(e) => setLogCategory(e.target.value as TimeCategory)}
                className="w-full rounded-lg border border-[#E7E5DF] bg-[#FAF9F6] px-3 py-2 text-xs text-[#1A1A18] focus:outline-none focus:bg-white focus:border-[#1A1A18]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_META[c].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-[#7A7872] mb-1">Hours</label>
              <input
                type="number"
                min={0}
                step="0.5"
                value={logHours}
                onChange={(e) => setLogHours(e.target.value)}
                className="w-full rounded-lg border border-[#E7E5DF] bg-[#FAF9F6] px-3 py-2 text-xs text-[#1A1A18] focus:outline-none focus:bg-white focus:border-[#1A1A18]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#7A7872] mb-1">
                Minutes
              </label>
              <input
                type="number"
                min={0}
                max={59}
                value={logMinutes}
                onChange={(e) => setLogMinutes(e.target.value)}
                className="w-full rounded-lg border border-[#E7E5DF] bg-[#FAF9F6] px-3 py-2 text-xs text-[#1A1A18] focus:outline-none focus:bg-white focus:border-[#1A1A18]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[#7A7872] mb-1">Note</label>
            <input
              type="text"
              value={logNote}
              onChange={(e) => setLogNote(e.target.value)}
              placeholder="e.g., Drafted Section 2.3 and cleaned bibliography"
              className="w-full rounded-lg border border-[#E7E5DF] bg-[#FAF9F6] px-3 py-2 text-xs text-[#1A1A18] placeholder:text-[#A3A19A] focus:outline-none focus:bg-white focus:border-[#1A1A18]"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[#1A1A18] text-white hover:bg-[#33332F] transition-colors"
            >
              <Plus size={13} />
              <span>Add Time Entry</span>
            </button>
          </div>
        </form>
      </div>

      {/* Session Log */}
      <section className="rounded-2xl border border-[#E7E5DF] bg-white overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#ECEAE4] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#1A1A18]">
            Logged Work Sessions ({sortedSessions.length})
          </h2>
        </div>
        {sortedSessions.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#8A8882]">
            No work sessions logged yet. Start the timer or add a manual entry above.
          </div>
        ) : (
          <div className="divide-y divide-[#F0EEE8]">
            {sortedSessions.map((session) => {
              const meta = CATEGORY_META[session.category] || CATEGORY_META.other;
              return (
                <div
                  key={session.id}
                  className="group flex items-center justify-between gap-4 px-5 py-3 hover:bg-[#FAF9F6] transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-medium text-[#1A1A18]">
                        {session.note}
                      </span>
                      <span
                        className="text-[10px] font-medium px-2 py-0.5 rounded-full"
                        style={{ backgroundColor: meta.softBg, color: meta.color }}
                      >
                        {meta.label}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#8A8882] mt-0.5">
                      {formatShortDate(session.date)}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs font-semibold text-[#1A1A18] tabular-nums bg-[#F5F4F0] px-2.5 py-1 rounded-lg">
                      {formatDuration(session.minutes)}
                    </span>
                    <button
                      type="button"
                      onClick={() => deleteSession(session.id)}
                      className="p-1.5 rounded-lg text-[#A3A19A] hover:text-[#B54635] hover:bg-[#FDF1EE] opacity-0 group-hover:opacity-100 transition-all"
                      title="Delete session"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
