import { db } from '@/lib/db';
import { requirePage } from '@/lib/auth';
import { PageHead } from '@/components/admin/ui';
import { UsersManager } from '@/components/admin/UsersManager';

export const metadata = { title: 'Team & roles' };

export default async function UsersPage() {
  const me = await requirePage('users.manage');
  const users = await db.user.findMany({ orderBy: { createdAt: 'asc' } });
  return (
    <>
      <PageHead title="Team & roles" sub="Role-based access control: Admin, Moderator and Staff with granular permissions." />
      <UsersManager meId={me.id} users={users.map((u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, permissions: u.permissions, active: u.active }))} />
    </>
  );
}
