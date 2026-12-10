import { useCallback } from 'react';
import { useAuth } from './useAuth';

export function usePermission() {
  const { user } = useAuth();

  const can = useCallback(
    (moduleName, actionName) => {
      if (!user) return false;
      if (user.role === 'admin') return true;
      return Boolean(user.permissions?.[moduleName]?.[actionName]);
    },
    [user]
  );

  const canAny = useCallback(
    (checks = []) => checks.some(([mod, act]) => can(mod, act)),
    [can]
  );

  return {
    can,
    canAny,
    isAdmin: user?.role === 'admin',
  };
}
