interface FuelPumpImageProps {
  size?: number;
  className?: string;
}

/**
 * The official fuel pump emoji artwork (U+26FD, Twemoji 26fd.svg), used near
 * the gauge and inside every warning. The asset is unmodified.
 */
export function FuelPumpImage({ size = 40, className }: FuelPumpImageProps) {
  return (
    <img
      className={className ? `fuel-pump-image ${className}` : 'fuel-pump-image'}
      src="/fuel-pump.svg"
      width={size}
      height={size}
      alt=""
      draggable={false}
      data-fuel-image="u26fd"
    />
  );
}
