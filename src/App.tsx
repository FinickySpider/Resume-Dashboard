import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import { DashboardLayout } from './components/layout/DashboardLayout'
import { Dashboard } from './pages/Dashboard'
import { MasterProfile } from './pages/MasterProfile'
import { ResumeLibrary } from './pages/ResumeLibrary'
import { JobLibrary } from './pages/JobLibrary'
import { TailorResume } from './pages/TailorResume'
import { SettingsPage } from './pages/Settings'
import { ResumeEditor } from './pages/ResumeEditor'
import { AppProvider } from './context/AppContext'

function App() {
  return (
    <AppProvider>
      <Router>
        <Routes>
          <Route path="/" element={<DashboardLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="profile" element={<MasterProfile />} />
            <Route path="resumes" element={<ResumeLibrary />} />
            <Route path="resumes/:id" element={<ResumeEditor />} />
            <Route path="jobs" element={<JobLibrary />} />
            <Route path="tailor" element={<TailorResume />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
        </Routes>
      </Router>
    </AppProvider>
  )
}

export default App
