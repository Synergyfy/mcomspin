'use client';
import { AuthProxy } from '../proxy';
export default function AgentLayout({ children }: { children: React.ReactNode }) {
  return <AuthProxy allowedRoles={['AccountManager','SuperAdmin']}>{children}</AuthProxy>;
}
