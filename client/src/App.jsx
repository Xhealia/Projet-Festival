import { Routes, Route } from 'react-router-dom';
import DrawPage from './pages/DrawPage.jsx';
import AquariumPage from './pages/AquariumPage.jsx';

export default function App() {
  return (
      <main className='page'>
        <Routes>
          <Route path='/' element={<DrawPage />} />
          <Route path='/aquarium' element={<AquariumPage />} />
          <Route path='*' element={<p>Page introuvable.</p>} />
        </Routes>
      </main>
  );
}