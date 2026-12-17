export default function Logo({ size = 38, className = '' }: { size?: number; className?: string }) {
  return (
    <img
      src="/images/nuvora-logo.png"
      alt="Logo Nuvora"
      width={size}
      height={size}
      draggable={false}
      className={`block object-contain ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
