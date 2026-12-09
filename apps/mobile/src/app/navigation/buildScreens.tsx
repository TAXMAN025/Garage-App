import type { ComponentType } from 'react';
import { makeStubScreen, type StubSpec } from './StubScreen';

type Spec = StubSpec & { modal?: 'modal' | 'fullScreenModal' };

export interface ScreenDef {
  name: string;
  title: string;
  component: ComponentType;
  presentation?: 'modal' | 'fullScreenModal';
}

/**
 * Registry → screen definitions. `overrides` supplies real screens; everything else is a stub.
 * Components are created once at module load, so React keeps their identity stable.
 */
export function buildScreens(
  registry: Record<string, Spec>,
  overrides: Record<string, ComponentType> = {},
): ScreenDef[] {
  return Object.entries(registry).map(([name, spec]) => ({
    name,
    title: spec.title,
    component: overrides[name] ?? makeStubScreen(name, spec),
    presentation: spec.modal,
  }));
}
