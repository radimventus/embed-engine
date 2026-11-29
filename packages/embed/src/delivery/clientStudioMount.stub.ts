/**
 * Node / `tsc` stub for `@client-studio/embed-mount`.
 * Vite overrides this alias to `apps/client-studio/src/embed/mountClientStudio.tsx`.
 */

import type { DecisionSessionRuntime } from "@embed-engine/runtime";

export type MountClientStudioOptions = {
  readonly target: HTMLElement;
  readonly runtime?: DecisionSessionRuntime;
  readonly objectId?: string;
  readonly presentation?: "house" | "real_estate";
  readonly realEstateConceptId?: string;
  readonly assetBase?: string;
};

export type ClientStudioMountHandle = {
  readonly dispose: () => void;
  readonly rootElement: HTMLElement;
  readonly getDeliveryState: () => EmbedDeliveryState | null;
};

export type EmbedDeliveryState = {
  readonly requestedHouseId: string | null;
  readonly resolvedHouseId: string;
  readonly projectId: string;
  readonly packageRoot: string;
  readonly permittedHouses: readonly { readonly houseId: string; readonly name: string }[];
  readonly normalizedPresentationAssets: unknown;
  readonly activeHouseId: string;
  readonly activeRoomId: string | null;
};

export function mountClientStudio(
  _options: MountClientStudioOptions,
): ClientStudioMountHandle {
  throw new Error(
    "Client Studio mount requires the Embed Vite bundle (stub loaded in Node tests).",
  );
}
