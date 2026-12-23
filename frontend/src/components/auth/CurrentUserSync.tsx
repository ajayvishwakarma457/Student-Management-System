import { useEffect } from 'react';

import { useCurrentUser } from '../../hooks/useCurrentUser';
import { useAuthStore } from '../../stores/auth.store';

// ==========================================
// Current User Synchronization
// ==========================================

export default function CurrentUserSync() {
  const { data } = useCurrentUser();

  const updateUser = useAuthStore(
    (state) => state.updateUser
  );

  useEffect(() => {
    if (!data) {
      return;
    }

    void updateUser(
      data.user,
      data.sessionId
    ).catch(() => {
      console.error(
        'Unable to synchronize authenticated user.'
      );
    });
  }, [data, updateUser]);

  return null;
}