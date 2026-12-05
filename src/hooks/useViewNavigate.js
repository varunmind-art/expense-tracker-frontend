import { useCallback } from 'react';
import { flushSync } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { runViewTransition } from '../utils/viewTransitions';

/**
 * Router navigation wrapped in the Same-Document View Transitions API with
 * progressive fallback and post-navigation focus routing to the new page <h1>.
 */
export function useViewNavigate() {
  const navigate = useNavigate();

  return useCallback(
    (to, options = {}) => {
      const { focusHeading = true, onFinished, ...routerOptions } = options;
      runViewTransition(
        () => {
          flushSync(() => {
            navigate(to, routerOptions);
          });
        },
        {
          focusSelector: focusHeading ? 'main h1' : null,
          onFinished,
        }
      );
    },
    [navigate]
  );
}
