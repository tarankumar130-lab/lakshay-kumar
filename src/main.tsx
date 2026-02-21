import {StrictMode, Component, ErrorInfo, ReactNode} from 'react';
import {createRoot} from 'react-dom/client';
import { AlertTriangle, RefreshCcw } from 'lucide-react';
import App from './App';
import './index.css';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-zinc-50 flex items-center justify-center p-6">
          <div className="brutal-border bg-white p-12 max-w-2xl w-full text-center space-y-8">
            <div className="inline-flex items-center justify-center w-20 h-20 bg-red-100 text-red-600 rounded-full mb-4">
              <AlertTriangle size={40} />
            </div>
            <h1 className="font-display text-4xl md:text-6xl uppercase leading-none">
              Something went <span className="text-red-600">critically</span> wrong.
            </h1>
            <p className="text-xl text-zinc-500 font-medium">
              The AI Oracle encountered an unexpected glitch in the matrix.
            </p>
            <div className="bg-zinc-100 p-4 font-mono text-xs text-left overflow-auto max-h-40 brutal-border">
              {this.state.error?.toString()}
            </div>
            <button 
              onClick={() => window.location.reload()}
              className="brutal-btn bg-brutal-black text-white flex items-center gap-2 mx-auto"
            >
              <RefreshCcw size={18} /> Reboot System
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
