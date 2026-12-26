import { Crosshair, Factory, Hammer, HeartPulse, Radar, Radio, Truck, Zap } from 'lucide-react';
import { AirRoleIconSvg, DivisionIconSvg, NavalRoleIconSvg } from '../../map/unitSprites';
import type { ResearchBranch } from '../../sim-core';

/** One plain icon for each branch: steel blue for the forces, gold for the country. */
export function BranchIcon({ branch, size = 18 }: { branch: ResearchBranch; size?: number }) {
  const box = { width: size * 1.4, height: size };
  const force = 'text-sky-300';
  const country = 'text-gold';
  switch (branch) {
    case 'smallArms':
      return <span className={force} style={box}><DivisionIconSvg kind="infantry" className="h-full w-full" /></span>;
    case 'tanks':
      return <span className={force} style={box}><DivisionIconSvg kind="armor" className="h-full w-full" /></span>;
    case 'artillery':
      return <span className={force} style={box}><DivisionIconSvg kind="artillery" className="h-full w-full" /></span>;
    case 'air':
      return <span className={force} style={box}><AirRoleIconSvg kind="fighter" className="h-full w-full" /></span>;
    case 'helicopters':
      return (
        <svg viewBox="0 0 28 20" style={box} className={force} aria-hidden="true">
          <path d="M3 3h18M12 3v3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M6 12a6 5 0 0 1 6-6h3c2 0 3 2 4 4l7 1v2l-8 1c-1 1-2 2-4 2h-4a4 4 0 0 1-4-4Z" fill="currentColor" />
          <path d="M8 11.5a4 3.5 0 0 1 4-3.5v3.5Z" fill="#0f172a" />
          <path d="M5 18.5h13" stroke="#D4A13E" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'navy':
      return <span className={force} style={box}><NavalRoleIconSvg kind="warship" className="h-full w-full" /></span>;
    case 'vehicles':
      return <Truck size={size} className={force} />;
    case 'support':
      return <Radio size={size} className={force} />;
    case 'antiTank':
      return <Crosshair size={size} className={force} />;
    case 'airDefense':
      return <Radar size={size} className={force} />;
    case 'industry':
      return <Factory size={size} className={country} />;
    case 'construction':
      return <Hammer size={size} className={country} />;
    case 'health':
      return <HeartPulse size={size} className={country} />;
    case 'power':
      return <Zap size={size} className={country} />;
  }
}
