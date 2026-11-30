/**
 * React hooks for data fetching, built on top of the `api` service.
 *
 * useApi          — generic fetch hook with loading / error / refetch
 * useReferenceData — cached reference data (departments, categories, wards)
 */

import { useState, useEffect, useCallback } from 'react';
import { api } from '@/services/api';

/**
 * Fetch data from an API function.
 *
 * @param {() => Promise} apiFn  — any function returning a promise (e.g. () => api.getDashboard())
 * @param {Array} deps          — dependency array; refetch when these change
 * @returns {{ data, loading, error, refetch }}
 */
export function useApi(apiFn, deps = []) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refetchKey, setRefetchKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const result = await apiFn();
        if (!cancelled) setData(result);
      } catch (err) {
        if (!cancelled) setError(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, refetchKey]);

  const refetch = useCallback(() => setRefetchKey((k) => k + 1), []);
  return { data, loading, error, refetch };
}

// Cache reference data so it's only fetched once across all pages.
let refCache = null;

export function useReferenceData() {
  const [data, setData] = useState(refCache);
  const [loading, setLoading] = useState(!refCache);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (refCache) return;
    let cancelled = false;
    (async () => {
      try {
        const ref = await api.getReference();
        refCache = ref;
        if (!cancelled) setData(ref);
      } catch (err) {
        if (!cancelled) setError(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return { reference: data, loading, error };
}

// ---- Shared loading / error / empty UI helpers ----------------------------

export function LoadingSpinner({ label = 'Loading…' }) {
  return (
    <div className="flex flex-col items-center justify-center py-16">
      <div className="w-7 h-7 border-2 border-navy-600 border-t-transparent rounded-full animate-spin" />
      <p className="text-sm text-gray-400 mt-3">{label}</p>
    </div>
  );
}

export function ErrorState({ error: err, onRetry }) {
  return (
    <div className="card p-8 text-center">
      <div className="w-10 h-10 rounded-full bg-red-50 text-red-500 flex items-center justify-center mx-auto mb-3">
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      </div>
      <p className="text-sm font-medium text-navy-900">Something went wrong</p>
      <p className="text-xs text-gray-500 mt-1 max-w-sm mx-auto">
        {err?.message || 'An unexpected error occurred.'}
      </p>
      {onRetry && (
        <button onClick={onRetry} className="btn-secondary mt-4">
          Try Again
        </button>
      )}
    </div>
  );
}
