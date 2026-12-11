import { Navigate, Route, Routes } from 'react-router'
import { Layout } from './components/Layout'
import { RequirePermission } from './components/RequirePermission'
import { MyItemsPage } from './features/my-items/MyItemsPage'
import { TeamPage } from './features/team/TeamPage'
import { ComingSoon } from './pages/ComingSoon'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<MyItemsPage />} />
        <Route
          path="equipo"
          element={
            <RequirePermission action="team.viewMissingUpdates">
              <TeamPage />
            </RequirePermission>
          }
        />
        <Route
          path="proyectos"
          element={
            <RequirePermission action="project.viewSummary">
              <ComingSoon
                title="Proyectos"
                description="Próximamente: avance por proyecto, reasignación y prioridades."
              />
            </RequirePermission>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
