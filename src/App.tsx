import { lazy, Suspense } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { Layout } from '@/components/layout/Layout';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { PageLoader } from '@/components/ui/LoadingSkeleton';

// Route-level code splitting: each page becomes its own chunk, fetched on first visit.
const HomePage = lazy(() => import('@/pages/HomePage'));
const SearchPage = lazy(() => import('@/pages/SearchPage'));
const ExplorePage = lazy(() => import('@/pages/ExplorePage'));
const SchedulePage = lazy(() => import('@/pages/SchedulePage'));
const AnimeDetailPage = lazy(() => import('@/pages/AnimeDetailPage'));
const WatchPage = lazy(() => import('@/pages/WatchPage'));
const AboutPage = lazy(() => import('@/pages/AboutPage'));
const HistoryPage = lazy(() => import('@/pages/HistoryPage'));
const MyListPage = lazy(() => import('@/pages/MyListPage'));
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'));

export default function App() {
  const location = useLocation();

  return (
    <Layout>
      {/* Keyed by pathname so navigating away from a crashed route always recovers. */}
      <ErrorBoundary resetKey={location.pathname}>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/explore" element={<ExplorePage />} />
            <Route path="/trending" element={<ExplorePage />} />
            <Route path="/schedule" element={<SchedulePage />} />
            <Route path="/anime/:id" element={<AnimeDetailPage />} />
            <Route path="/anime/:id/:slug" element={<AnimeDetailPage />} />
            <Route path="/watch/:id" element={<WatchPage />} />
            <Route path="/watch/:id/:slug" element={<WatchPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/my-list" element={<MyListPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </Layout>
  );
}
