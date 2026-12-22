import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { isConfigured } from './firebase';
import { AuthProvider } from './auth';
import { Header, Stars } from './components/ui';
import Home from './pages/Home';
import Create from './pages/Create';
import PollPage from './pages/Poll';

function Setup() {
  return (
    <main className="page">
      <section className="panel">
        <h1 className="h-pixel">Almost there</h1>
        <p>
          Firebase isn't configured yet. Copy <code>.env.example</code> to <code>.env.local</code>, fill
          in your web app's config, and restart <code>npm run dev</code>.
        </p>
      </section>
    </main>
  );
}

export default function App() {
  if (!isConfigured) {
    return (
      <>
        <Stars />
        <Setup />
      </>
    );
  }
  return (
    <BrowserRouter>
      <AuthProvider>
        <Stars />
        <Header />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/new" element={<Create />} />
          <Route path="/t/:id" element={<PollPage />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
