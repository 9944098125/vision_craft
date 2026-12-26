import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { MotionConfig } from 'framer-motion';
import ErrorBoundary from '@/components/common/ErrorBoundary';
import NotificationContainer from '@/components/feedback/NotificationContainer';
import { AppRoutes } from '@/routes/AppRoutes';
import { initializeAuth } from '@/store/slices/authSlice';

export function App() {
  const dispatch = useDispatch();
  const theme = useSelector((state) => state.auth.user?.preferences?.theme || 'system');

  useEffect(() => {
    dispatch(initializeAuth());
  }, [dispatch]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem('visioncraft-theme', theme);
    } catch {
      // Theme still applies for the current page when browser storage is unavailable.
    }
  }, [theme]);

  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <AppRoutes />
        <NotificationContainer />
      </MotionConfig>
    </ErrorBoundary>
  );
}

export default App;
