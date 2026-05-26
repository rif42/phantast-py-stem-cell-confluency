import { useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import { db } from '../db';

export function useBackendSync() {
  const { token } = useAuth();

  const syncPresetsToCloud = useCallback(async () => {
    if (!token) return;
    const preset = await db.presets.get('default');
    const nodes = preset?.nodes ?? [];
    await api.savePipeline('Default', nodes);
  }, [token]);

  const loadPresetsFromCloud = useCallback(async () => {
    if (!token) return;
    const presets = await api.listPipelines();
    if (presets.length > 0) {
      const latest = presets[presets.length - 1];
      const nodes = JSON.parse(latest.nodes_json);
      await db.presets.put({
        id: 'default',
        name: 'Default',
        nodes,
        createdAt: new Date(),
      });
    }
  }, [token]);

  const syncResultsToCloud = useCallback(async () => {
    if (!token) return;
    const localResults = await db.results.toArray();
    for (const r of localResults) {
      try {
        await api.saveResult(r.imageName, r.confluency, r.metadata || {});
      } catch (e) {
        console.warn('Failed to sync result:', r.imageName, e);
      }
    }
  }, [token]);

  return { syncPresetsToCloud, loadPresetsFromCloud, syncResultsToCloud };
}
