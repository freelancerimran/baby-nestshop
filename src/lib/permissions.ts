import type { Role } from '@prisma/client';

export const PERMISSIONS = [
  { key: 'orders.view', label: 'View orders', group: 'Orders' },
  { key: 'orders.create', label: 'Create manual orders', group: 'Orders' },
  { key: 'orders.edit', label: 'Update status & notes', group: 'Orders' },
  { key: 'orders.discount', label: 'Custom price / discount on orders', group: 'Orders' },
  { key: 'orders.verify_payment', label: 'Verify bKash/Nagad payments', group: 'Orders' },
  { key: 'orders.courier', label: 'Book & sync courier', group: 'Orders' },
  { key: 'orders.cancel', label: 'Cancel / return orders', group: 'Orders' },
  { key: 'orders.delete', label: 'Delete orders permanently', group: 'Orders' },
  { key: 'coupons.manage', label: 'Create & manage coupons', group: 'Catalog' },
  { key: 'products.view', label: 'View products', group: 'Catalog' },
  { key: 'products.manage', label: 'Manage products, brands, categories', group: 'Catalog' },
  { key: 'stock.view', label: 'View stock', group: 'Inventory' },
  { key: 'stock.adjust', label: 'Adjust stock', group: 'Inventory' },
  { key: 'shipments.manage', label: 'Shipments & finance', group: 'Inventory' },
  { key: 'reports.view', label: 'View & export reports', group: 'Insights' },
  { key: 'content.manage', label: 'Edit homepage, hero & pages', group: 'Content' },
  { key: 'landing.manage', label: 'Build & publish landing pages', group: 'Content' },
  { key: 'settings.manage', label: 'Settings, payments, couriers, tracking', group: 'System' },
  { key: 'users.manage', label: 'Manage team & roles', group: 'System' },
] as const;

export type Permission = (typeof PERMISSIONS)[number]['key'];
export const ALL_PERMISSIONS: Permission[] = PERMISSIONS.map((p) => p.key);

export const DEFAULT_PERMISSIONS: Record<Role, Permission[]> = {
  ADMIN: ALL_PERMISSIONS,
  MODERATOR: [
    'orders.view', 'orders.create', 'orders.edit', 'orders.discount', 'orders.verify_payment', 'orders.courier', 'orders.cancel',
    'products.view', 'products.manage', 'coupons.manage', 'stock.view', 'stock.adjust', 'reports.view', 'content.manage', 'landing.manage',
  ],
  STAFF: ['orders.view', 'orders.create', 'orders.edit', 'orders.courier', 'products.view', 'stock.view'],
};

export const can = (user: { role: Role; permissions: string[] } | null | undefined, p: Permission) =>
  !!user && (user.role === 'ADMIN' || user.permissions.includes(p));
