import { useCallback, useEffect, useState } from 'react';
import {
  History,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { ClassificationBadge } from '../components/ClassificationBadge';
import { extractApiError, spamGuardApi } from '../services/api';
import type { HistoryItem } from '../types';

interface EmailHistoryPageProps {
  refreshSignal: number;
  onHistoryChanged: () => void;
  onNotify: (toast: {
    type: 'success' | 'error' | 'info';
    title: string;
    description?: string;
  }) => void;
}

export function EmailHistoryPage({
  refreshSignal,
  onHistoryChanged,
  onNotify,
}: EmailHistoryPageProps) {
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'ALL' | 'SPAM' | 'HAM'>('ALL');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await spamGuardApi.getHistory({
        search: search.trim(),
        filter,
        limit: 100,
      });
      setItems(res.items);
      setTotal(res.total);
    } catch (err) {
      onNotify({
        type: 'error',
        title: 'Failed to Load History',
        description: extractApiError(err),
      });
    } finally {
      setLoading(false);
    }
  }, [filter, onNotify, search]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadHistory();
    }, 200);
    return () => window.clearTimeout(timer);
  }, [loadHistory, refreshSignal]);

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await spamGuardApi.deleteHistoryRecord(id);
      setItems((prev) => prev.filter((item) => item.id !== id));
      setTotal((prev) => Math.max(0, prev - 1));
      onHistoryChanged();
      onNotify({
        type: 'success',
        title: 'Record Deleted',
        description: 'Classification entry removed from MongoDB.',
      });
    } catch (err) {
      onNotify({
        type: 'error',
        title: 'Delete Failed',
        description: extractApiError(err),
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Search and Filter Bar */}
      <div className="sg-card flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="history-search-input"
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by email subject or message content..."
            className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#6366F1] focus:outline-none focus:ring-2 focus:ring-[#6366F1]/20 dark:border-slate-700 dark:bg-[#0B1120] dark:text-[#F8FAFC]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['ALL', 'SPAM', 'HAM'] as const).map((tab) => (
            <button
              key={tab}
              id={`history-filter-${tab.toLowerCase()}`}
              type="button"
              onClick={() => setFilter(tab)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                filter === tab
                  ? 'bg-[#6366F1] text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#0B1120] dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {tab}
            </button>
          ))}
          <button
            type="button"
            onClick={() => void loadHistory()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#0B1120] dark:text-slate-200 dark:hover:bg-slate-800"
            aria-label="Refresh history"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* History Table */}
      <div className="sg-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800/80">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Stored Records ({total})
          </span>
        </div>

        {loading && items.length === 0 ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-[#6366F1]" />
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <History className="h-9 w-9 text-slate-400" />
            <p className="mt-3 text-sm font-semibold text-slate-800 dark:text-slate-200">
              No matching classification history
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Try clearing your search filter or analyze a new email first.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full table-fixed text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-[#0B1120]/50 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Email Subject & Preview</th>
                  <th className="w-32 px-4 py-3 font-medium">Classification</th>
                  <th className="w-28 px-4 py-3 font-medium">Confidence</th>
                  <th className="w-44 px-4 py-3 font-medium">Date & Time</th>
                  <th className="w-28 px-4 py-3 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
                {items.map((item) => {
                  const isExpanded = expandedId === item.id;
                  return (
                    <tr
                      key={item.id}
                      className="transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-3.5">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedId(isExpanded ? null : item.id)
                          }
                          className="w-full text-left"
                        >
                          <p className="truncate font-medium text-slate-900 dark:text-[#F8FAFC]">
                            {item.subject}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                            {item.content_preview}
                          </p>
                          {isExpanded && item.explanation && (
                            <p className="mt-2 whitespace-normal rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs leading-relaxed text-slate-700 dark:border-slate-700/70 dark:bg-[#0B1120] dark:text-slate-300">
                              {item.explanation}
                            </p>
                          )}
                        </button>
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <ClassificationBadge prediction={item.prediction} />
                      </td>
                      <td className="tabular-nums px-4 py-3.5 align-top font-semibold text-slate-800 dark:text-slate-200">
                        {item.confidence.toFixed(1)}%
                      </td>
                      <td className="tabular-nums whitespace-nowrap px-4 py-3.5 align-top text-xs text-slate-500 dark:text-slate-400">
                        {new Date(item.timestamp).toLocaleString()}
                      </td>
                      <td className="px-4 py-3.5 text-right align-top">
                        <button
                          id={`delete-history-${item.id}`}
                          type="button"
                          onClick={() => void handleDelete(item.id)}
                          disabled={deletingId === item.id}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-500/25 bg-red-500/10 px-2.5 py-1.5 text-xs font-medium text-[#EF4444] transition-colors hover:bg-red-500/20 disabled:opacity-50"
                          aria-label={`Delete history record ${item.subject}`}
                        >
                          {deletingId === item.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                          Delete
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
