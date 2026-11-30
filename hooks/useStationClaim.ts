/**
 * @fileoverview Reusable React hook for discovering and updating staff station assignments
 * (single Counter or Cubicle) and multi-service subscriptions via /api/workstation/station-claim.
 *
 * Adheres strictly to AGENTS.md standards:
 * - Full TypeScript typing with zero unvalidated assertions
 * - Solid surface styling integration
 * - Zero emojis in comments or UI
 *
 * @module hooks/useStationClaim
 */

'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { fetchWithDeadline } from '@/lib/requestFetch';

/** Available counter descriptor with live occupancy. */
export interface AvailableCounter {
  counter_number: number;
  label: string;
  on_break: boolean;
  occupiedBy: { userId: number; username: string } | null;
}

/** Available cubicle descriptor with live occupancy. */
export interface AvailableCubicle {
  id: number;
  cubicleNum: string;
  category: string | null;
  room: number | null;
  subcategory: string | null;
  doctorId: string | null;
  doctorName?: string | null;
  on_break: boolean;
  occupiedBy: { userId: number; username: string } | null;
}

/** Hospital service definition. */
export interface StationServiceOption {
  id: number;
  label_en: string;
  requires_nurse?: boolean | null;
  requires_registration?: boolean | null;
}

/** Caller's current saved station assignment. */
export interface CurrentStationAssignment {
  counter: number | null;
  cubicleId: number | null;
  services: string[];
}

/** Return contract for useStationClaim. */
export interface UseStationClaimReturn {
  loading: boolean;
  saving: boolean;
  error: string | null;
  userRole: string | null;
  stationLockedByTransfer: boolean;
  assignment: CurrentStationAssignment;
  savedConfiguration: CurrentStationAssignment | null;
  counters: AvailableCounter[];
  cubicles: AvailableCubicle[];
  services: StationServiceOption[];
  refresh: () => Promise<void>;
  claimStation: (params: {
    workstation: 'registration' | 'nurse';
    counter?: number;
    cubicleId?: number;
    services: string[];
  }) => Promise<{ ok: boolean; error?: string }>;
  removeStationClaim: (workstation?: 'registration' | 'nurse') => Promise<{ ok: boolean; error?: string }>;
}

/**
 * Hook to manage station claims and service checklists.
 *
 * @returns State and functions to read and update station configuration.
 */
export function useStationClaim(): UseStationClaimReturn {
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [stationLockedByTransfer, setStationLockedByTransfer] = useState<boolean>(false);

  const [assignment, setAssignment] = useState<CurrentStationAssignment>({
    counter: null,
    cubicleId: null,
    services: [],
  });
  const [savedConfiguration, setSavedConfiguration] = useState<CurrentStationAssignment | null>(null);
  const [counters, setCounters] = useState<AvailableCounter[]>([]);
  const [cubicles, setCubicles] = useState<AvailableCubicle[]>([]);
  const [services, setServices] = useState<StationServiceOption[]>([]);

  const mountedRef = useRef<boolean>(true);

  const refresh = useCallback(async () => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        if (mountedRef.current) setLoading(false);
        return;
      }

      const res = await fetchWithDeadline('/api/workstation/station-claim', {
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error || 'Failed to load station assignments.');
      }

      const data = await res.json();
      if (!mountedRef.current) return;

      setUserRole(typeof data.user?.role === 'string' ? data.user.role.toLowerCase().trim() : null);
      setStationLockedByTransfer(Boolean(data.stationLockedByTransfer));
      setAssignment(data.currentAssignment || { counter: null, cubicleId: null, services: [] });
      setSavedConfiguration(data.savedConfiguration || null);
      setCounters(data.counters || []);
      setCubicles(data.cubicles || []);
      setServices(data.services || []);
      setError(null);
    } catch (err) {
      if (mountedRef.current) {
        setError(err instanceof Error ? err.message : 'Unable to load station metadata.');
      }
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    void refresh();

    const channel = supabase
      .channel('staff-station-claim-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_counters' }, () => void refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_cubicles' }, () => void refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'counters' }, () => void refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'cubicle' }, () => void refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'doctors' }, () => void refresh())
      .subscribe();

    const handleFocus = () => void refresh();
    if (typeof window !== 'undefined') {
      window.addEventListener('focus', handleFocus);
    }

    // Periodic 30-second synchronization fallback for live occupancy changes
    const pollInterval = setInterval(() => void refresh(), 30_000);

    return () => {
      mountedRef.current = false;
      clearInterval(pollInterval);
      if (typeof window !== 'undefined') {
        window.removeEventListener('focus', handleFocus);
      }
      void supabase.removeChannel(channel);
    };
  }, [refresh]);

  const claimStation = useCallback(
    async (params: {
      workstation: 'registration' | 'nurse';
      counter?: number;
      cubicleId?: number;
      services: string[];
    }): Promise<{ ok: boolean; error?: string }> => {
      setSaving(true);
      setError(null);

      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session) {
          throw new Error('Authentication session expired. Please log in again.');
        }

        const res = await fetch('/api/workstation/station-claim', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify(params),
        });

        const json = await res.json().catch(() => ({}));

        if (!res.ok) {
          throw new Error(json.error || 'Failed to update station assignment.');
        }

        if (mountedRef.current) {
          if (params.workstation === 'registration') {
            const nextAssignment: CurrentStationAssignment = {
              counter: params.counter ?? null,
              cubicleId: null,
              services: params.services,
            };
            setAssignment(nextAssignment);
            setSavedConfiguration(nextAssignment);
          } else {
            const nextAssignment: CurrentStationAssignment = {
              counter: null,
              cubicleId: params.cubicleId ?? null,
              services: params.services,
            };
            setAssignment(nextAssignment);
            setSavedConfiguration(nextAssignment);
          }
        }

        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to save station assignment.';
        if (mountedRef.current) {
          setError(msg);
        }
        return { ok: false, error: msg };
      } finally {
        if (mountedRef.current) {
          setSaving(false);
        }
      }
    },
    []
  );

  const removeStationClaim = useCallback(
    async (workstation?: 'registration' | 'nurse'): Promise<{ ok: boolean; error?: string }> => {
      setSaving(true);
      setError(null);

      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session) {
          throw new Error('Authentication session expired. Please log in again.');
        }

        const url = workstation
          ? `/api/workstation/station-claim?workstation=${encodeURIComponent(workstation)}`
          : '/api/workstation/station-claim';

        const res = await fetch(url, {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        });

        const json = await res.json().catch(() => ({}));

        if (!res.ok) {
          throw new Error(json.error || 'Failed to remove station configuration.');
        }

        if (mountedRef.current) {
          if (workstation === 'registration') {
            setAssignment((prev) => ({
              ...prev,
              counter: null,
              services: [],
            }));
          } else if (workstation === 'nurse') {
            setAssignment((prev) => ({
              ...prev,
              cubicleId: null,
              services: [],
            }));
          } else {
            setAssignment({
              counter: null,
              cubicleId: null,
              services: [],
            });
          }
        }

        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to remove station assignment.';
        if (mountedRef.current) {
          setError(msg);
        }
        return { ok: false, error: msg };
      } finally {
        if (mountedRef.current) {
          setSaving(false);
        }
      }
    },
    []
  );

  return {
    loading,
    saving,
    error,
    userRole,
    stationLockedByTransfer,
    assignment,
    savedConfiguration,
    counters,
    cubicles,
    services,
    refresh,
    claimStation,
    removeStationClaim,
  };
}

