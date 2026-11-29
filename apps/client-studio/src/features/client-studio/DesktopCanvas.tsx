import type { ReactNode } from 'react';
import { useRealEstateConcept } from './real-estate/RealEstateContext';

type DesktopCanvasProps = {
  children: ReactNode;
};

export function DesktopCanvas({ children }: DesktopCanvasProps) {
  const realEstate = useRealEstateConcept();
  return (
    <div
      data-desktop-canvas
      className={`box-border w-full min-w-0 max-w-none shrink-0 grow-0 self-start overflow-x-hidden bg-embed-background-primary pt-0 ${
        realEstate === null
          ? 'desktop:w-canvas desktop:min-w-canvas desktop:max-w-canvas'
          : 'desktop:max-w-canvas'
      }`}
    >
      {children}
    </div>
  );
}
