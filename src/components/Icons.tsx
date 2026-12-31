import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function baseProps({ size = 24, ...props }: IconProps) {
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.9,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
    focusable: false as const,
    ...props,
  };
}

export function GaugeIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <path d="M4.2 17.5a9 9 0 1 1 15.6 0" />
      <path d="M12 13.5 16 9" />
      <circle cx="12" cy="14" r="1.4" fill="currentColor" stroke="none" />
      <path d="M5.5 20h13" />
    </svg>
  );
}

export function FillUpIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 8.2v7.6" />
      <path d="M8.2 12h7.6" />
    </svg>
  );
}

export function ChartIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <path d="M4 19.5h16" />
      <path d="M6.5 16v-4.5" />
      <path d="M11 16V7.5" />
      <path d="M15.5 16V10" />
      <path d="M20 16V5" />
    </svg>
  );
}

export function SlidersIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <path d="M5 7h8" />
      <path d="M17 7h2" />
      <circle cx="15" cy="7" r="2" />
      <path d="M5 17h2" />
      <path d="M11 17h8" />
      <circle cx="9" cy="17" r="2" />
      <path d="M5 12h14" opacity="0.0001" />
    </svg>
  );
}

export function PlusIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </svg>
  );
}

export function MinusIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <path d="M5 12h14" />
    </svg>
  );
}

export function CheckIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <path d="m5 12.5 4.2 4.2L19 7" />
    </svg>
  );
}

export function TrashIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <path d="M4.5 7h15" />
      <path d="M9.5 7V5.2c0-.7.5-1.2 1.2-1.2h2.6c.7 0 1.2.5 1.2 1.2V7" />
      <path d="M6.5 7l.8 12c.1.9.8 1.5 1.7 1.5h6c.9 0 1.6-.6 1.7-1.5l.8-12" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
    </svg>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <path d="m6 6 12 12" />
      <path d="M18 6 6 18" />
    </svg>
  );
}

export function TrendUpIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <path d="M5 16 10 11l3.2 3.2L19 8.5" />
      <path d="M14.5 8.5H19V13" />
    </svg>
  );
}

export function TrendDownIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <path d="M5 8l5 5 3.2-3.2L19 15.5" />
      <path d="M14.5 15.5H19V11" />
    </svg>
  );
}

export function TrendSteadyIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <path d="M5 12h14" />
      <path d="M14.5 7.5 19 12l-4.5 4.5" />
    </svg>
  );
}

export function BellIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <path d="M6.5 10a5.5 5.5 0 0 1 11 0c0 4 1.5 5.2 1.5 5.2H5s1.5-1.2 1.5-5.2Z" />
      <path d="M10 18.3a2.1 2.1 0 0 0 4 0" />
    </svg>
  );
}

export function BoltIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <path d="M13 3 5.8 13h5.5L11 21l7.2-10h-5.5L13 3Z" />
    </svg>
  );
}

export function InstallIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <path d="M12 4v10" />
      <path d="m8.2 10.2 3.8 3.8 3.8-3.8" />
      <path d="M5.5 18.5h13" />
    </svg>
  );
}

export function ShareIcon(props: IconProps) {
  return (
    <svg {...baseProps(props)}>
      <path d="M12 4v11" />
      <path d="m8.2 7.8 3.8-3.8 3.8 3.8" />
      <path d="M8 11H6.5A1.5 1.5 0 0 0 5 12.5v6A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-6A1.5 1.5 0 0 0 17.5 11H16" />
    </svg>
  );
}
