import { useEffect, useState } from 'react';
import type { SpaceBuildCapability } from '@/api/spaceCloud';
import { isTauriEnvironment } from '@/utils/browserMock';

export interface SpaceBuildCapabilityState extends SpaceBuildCapability {
  isLoading: boolean;
}

const LOADING_SPACE_CAPABILITY: SpaceBuildCapabilityState = {
  available: false,
  baseUrl: null,
  publicClientId: null,
  reason: null,
  environments: ['production'],
  activeEnvironment: 'production',
  isLoading: true,
};

const UNAVAILABLE_SPACE_CAPABILITY: SpaceBuildCapabilityState = {
  available: false,
  baseUrl: null,
  publicClientId: null,
  reason: 'Team Space requires a Tauri build with HAMUNA_SPACE_ENABLED=true',
  environments: ['production'],
  activeEnvironment: 'production',
  isLoading: false,
};

export function useSpaceBuildCapability(spaceEnvironment?: string | null): SpaceBuildCapabilityState {
  const [capability, setCapability] = useState<SpaceBuildCapabilityState>(() => (
    isTauriEnvironment() ? LOADING_SPACE_CAPABILITY : UNAVAILABLE_SPACE_CAPABILITY
  ));

  useEffect(() => {
    let cancelled = false;
    if (!isTauriEnvironment()) {
      return () => {
        cancelled = true;
      };
    }

    // Dynamic import keeps the 1,600-line Space API module out of the eager
    // App chunk; only the capability probe runs at startup, the rest of the
    // module is consumed by the lazy Space page.
    import('@/api/spaceCloud')
      .then(({ spaceGetCapability }) => spaceGetCapability())
      .then((next) => {
        if (!cancelled) {
          setCapability({
            ...next,
            environments: next.environments?.length ? next.environments : ['production'],
            activeEnvironment: next.activeEnvironment ?? 'production',
            isLoading: false,
          });
        }
      })
      .catch((error) => {
        if (cancelled) return;
        setCapability({
          ...UNAVAILABLE_SPACE_CAPABILITY,
          reason: error instanceof Error ? error.message : String(error),
        });
      });

    return () => {
      cancelled = true;
    };
  }, [spaceEnvironment]);

  return capability;
}
