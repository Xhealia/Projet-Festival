import { Routes, Route } from 'react-router-dom';
import DrawPage from './pages/DrawPage.jsx';
import AquariumPage from './pages/AquariumPage.jsx';

export default function App() {
  return (
    <Routes>
      <Route path='/' element={<DrawPage />} />
      <Route path='/aquarium' element={<AquariumPage />} />
      <Route path='*' element={<p style={{ padding: 24 }}>Page introuvable.</p>} />
    </Routes>
  );
}