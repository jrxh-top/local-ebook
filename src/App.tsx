import { Navigate, Route, Routes } from 'react-router-dom'
import ShelfPage from './pages/ShelfPage'
import ReaderPage from './pages/ReaderPage'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<ShelfPage />} />
      <Route path="/read/:id" element={<ReaderPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
