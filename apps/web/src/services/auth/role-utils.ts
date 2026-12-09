export type RoleValue = string | {
  name?: string | null;
  role?: RoleValue | null;
};

export function normalizeRoleName(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value !== 'object' || value === null) return '';
  if ('name' in value && typeof value.name === 'string') return value.name;
  return 'role' in value ? normalizeRoleName(value.role) : '';
}
