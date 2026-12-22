interface FuelPumpImageProps {
  size?: number;
  className?: string;
}

const ISO_FUEL_STROKES = [
  'm38.305 171.82v-138.16c0-2.3996 1.9318-4.3314 4.3314-4.3314h62.337c2.3996 0 4.3314 1.9318 4.3314 4.3314v138.16',
  'm38.305 84.414h71',
  'm26.559 171.82h94.492',
  'm157.64 55.626 9.4547 80.332c0.51043 4.2911-0.51199 8.6243-2.8865 12.235-4.4493 6.7648-12.811 9.8081-20.567 7.4859-7.7567-2.3222-13.07-9.4595-13.123-17.556l-0.0532-37.547c-2e-4 -8.9258-7.2356-16.161-16.161-16.161',
];
const ISO_FUEL_NOZZLE =
  'm125.21 23.179v10.102c3.3851 1.4714 6.7715 2.9434 11.189 6.3945 4.418 3.4511 9.8683 8.8808 13.15 15.35 3.2821 6.4688 4.3957 13.976 5.5098 21.482l18.377-8.5a81.074 81.074 0 0 0-48.227-44.828z';
const ISO_FUEL_TANK = 'M38.305 84.414h71v87.406h-71z';

/**
 * ISO 7000:2019 reference no. 0245 "Fuel" — the standard fuel-gauge symbol
 * (to indicate low fuel / identify the fuel gauge). Drawn with currentColor
 * so it stays high-contrast on dark, yellow, and red surfaces.
 */
export function FuelPumpImage({ size = 40, className }: FuelPumpImageProps) {
  return (
    <svg
      className={className ? `fuel-pump-image ${className}` : 'fuel-pump-image'}
      width={size}
      height={size}
      viewBox="0 0 200 200"
      aria-hidden="true"
      focusable="false"
      data-fuel-image="iso-7000-0245"
    >
      <g fill="none" stroke="currentColor" strokeWidth="10">
        {ISO_FUEL_STROKES.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
      <path fill="currentColor" d={ISO_FUEL_TANK} />
      <path fill="currentColor" d={ISO_FUEL_NOZZLE} />
    </svg>
  );
}
