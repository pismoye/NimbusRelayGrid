import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import GridHall from './views/GridHall';
import GridDetails from './views/GridDetails';
import MyEntries from './views/MyEntries';
import { ToastProvider } from './components/ToastContainer';
import { Zap } from 'lucide-react';

function App() {
  return (
    <ToastProvider>
      <Router>
        <div className="min-h-screen bg-cyber-bg text-white font-sans selection:bg-cyber-primary selection:text-white">
          <header className="border-b border-white/10 backdrop-blur-md sticky top-0 z-50 bg-cyber-bg/80">
            <div className="container mx-auto px-4 h-16 flex items-center justify-between">
              <Link to="/" className="flex items-center gap-2 group">
                <div className="p-2 bg-cyber-primary/10 rounded-lg group-hover:bg-cyber-primary/20 transition-colors">
                  <Zap className="w-6 h-6 text-cyber-primary" />
                </div>
              <span className="text-xl font-bold tracking-tight">
                CIPHER<span className="text-cyber-primary">PULSE</span>
              </span>
              </Link>

              <nav className="hidden md:flex items-center gap-8">
                <Link to="/" className="text-sm font-medium text-gray-400 hover:text-white transition-colors">GRID HALL</Link>
                <Link to="/my-entries" className="text-sm font-medium text-gray-400 hover:text-white transition-colors">MY ENTRIES</Link>
              </nav>

              <ConnectButton
                accountStatus="address"
                chainStatus="icon"
                showBalance={false}
              />
            </div>
          </header>

          <main className="container mx-auto px-4 py-8">
            <Routes>
              <Route path="/" element={<GridHall />} />
              <Route path="/grid/:id" element={<GridDetails />} />
              <Route path="/my-entries" element={<MyEntries />} />
            </Routes>
          </main>
        </div>
      </Router>
    </ToastProvider>
  );
}

export default App;
