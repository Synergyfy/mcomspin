export type PegDensity = 'low' | 'medium' | 'high';
export type BallSpeed = 'slow' | 'normal' | 'fast';

export interface CustomerGamePhysicsConfig {
  pegDensity: PegDensity;
  ballSpeed: BallSpeed;
  bounce: number;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

export function getCustomerGamePhysicsConfig(metadata: unknown): CustomerGamePhysicsConfig {
  const adminConfig = asRecord(asRecord(metadata)?.adminConfig);
  const plinkoConfig = asRecord(adminConfig?.plinko);
  const density = plinkoConfig?.pegDensity;
  const speed = plinkoConfig?.ballSpeed;
  const bounce = plinkoConfig?.bounce;

  return {
    pegDensity: density === 'low' || density === 'medium' || density === 'high'
      ? density
      : 'high',
    ballSpeed: speed === 'slow' || speed === 'normal' || speed === 'fast'
      ? speed
      : 'normal',
    bounce: typeof bounce === 'number' && Number.isFinite(bounce)
      ? Math.max(0, Math.min(1, bounce))
      : 0.6,
  };
}
