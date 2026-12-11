import { Navigate, Route, Routes } from 'react-router'
import { Layout } from './components/Layout'
import { MyItemsPage } from './features/my-items/MyItemsPage'
import { ComingSoon } from './pages/ComingSoon'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<MyItemsPage />} />
        <Route
          path="equipo"
          element={
            <ComingSoon
              title="Equipo"
              description="Próximamente: quién no cargó el parte, bloqueos, vista de daily y burndown."
            />
          }
        />
        <Route
          path="proyectos"
          element={
            <ComingSoon
              title="Proyectos"
              description="Próximamente: avance por proyecto, reasignación y prioridades."
            />
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
