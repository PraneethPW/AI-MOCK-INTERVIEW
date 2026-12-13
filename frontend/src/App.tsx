import { lazy, Suspense, Component, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import { Loading } from './components/UI'
import LandingPage from './pages/LandingPage'
const AppShell = lazy(() => import('./components/AppShell'))
const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const ResumePage = lazy(() => import('./pages/ResumePage'))
const InterviewPage = lazy(() => import('./pages/InterviewPage'))
const ReportsPage = lazy(() => import('./pages/ReportsPage'))
const HistoryPage = lazy(() => import('./pages/HistoryPage'))
const AuthPage = lazy(() => import('./pages/AuthPage'))
class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? (
      <div className="fatal-error">
        <h1>Let’s get you back on track.</h1>
        <p>This page could not load. Your saved progress is still available.</p>
        <button className="button button-dark" onClick={() => window.location.assign('/app')}>
          Open workspace
        </button>
      </div>
    ) : (
      this.props.children
    )
  }
}
function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <BrowserRouter>
          <Suspense fallback={<Loading label="Opening INTERPREPAI…" />}>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<AuthPage mode="login" />} />
              <Route path="/signup" element={<AuthPage mode="signup" />} />
              <Route path="/app" element={<AppShell />}>
                <Route index element={<DashboardPage />} />
                <Route path="resume" element={<ResumePage />} />
                <Route path="interview" element={<InterviewPage />} />
                <Route path="interviews/:id" element={<InterviewPage />} />
                <Route path="reports/:id" element={<ReportsPage />} />
                <Route path="history" element={<HistoryPage />} />
              </Route>
              {['dashboard', 'resume', 'interview', 'reports'].map((path) => (
                <Route
                  key={path}
                  path={`/${path}`}
                  element={
                    <Navigate
                      to={
                        path === 'dashboard' ? '/app' : path === 'reports' ? '/app/history' : `/app/${path}`
                      }
                      replace
                    />
                  }
                />
              ))}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </MotionConfig>
    </ErrorBoundary>
  )
}
export default App
