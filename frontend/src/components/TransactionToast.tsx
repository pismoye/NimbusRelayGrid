import { useEffect } from 'react';
import { X, CheckCircle2, AlertCircle, ExternalLink, Loader2 } from 'lucide-react';

export type ToastType = 'pending' | 'success' | 'error';

export interface Toast {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
  hash?: string;
  autoClose?: boolean;
}

interface TransactionToastProps {
  toast: Toast;
  onClose: (id: string) => void;
}

export default function TransactionToast({ toast, onClose }: TransactionToastProps) {

  useEffect(() => {
    if (toast.autoClose && toast.type !== 'pending') {
      const timer = setTimeout(() => {
        onClose(toast.id);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [toast.autoClose, toast.type, toast.id, onClose]);

  const getExplorerUrl = (hash: string) => {
    // Sepolia Testnet
    return `https://sepolia.etherscan.io/tx/${hash}`;
  };

  const icons = {
    pending: <Loader2 className="w-5 h-5 animate-spin text-blue-400" />,
    success: <CheckCircle2 className="w-5 h-5 text-green-400" />,
    error: <AlertCircle className="w-5 h-5 text-red-400" />,
  };

  const colors = {
    pending: 'border-blue-500/30 bg-blue-500/10',
    success: 'border-green-500/30 bg-green-500/10',
    error: 'border-red-500/30 bg-red-500/10',
  };

  return (
    <div
      className={`relative w-full max-w-sm p-4 border rounded-lg shadow-lg backdrop-blur-sm transition-all duration-300 animate-slideIn ${colors[toast.type]}`}
    >
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0 mt-0.5">{icons[toast.type]}</div>

        <div className="flex-1 min-w-0">
          <h4 className="text-sm font-bold text-white mb-1">{toast.title}</h4>
          {toast.message && (
            <p className="text-xs text-gray-300 mb-2">{toast.message}</p>
          )}
          {toast.hash && (
            <a
              href={getExplorerUrl(toast.hash)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-cyber-primary hover:text-cyber-primary/80 transition-colors font-mono"
            >
              <span className="truncate max-w-[200px]">{toast.hash}</span>
              <ExternalLink className="w-3 h-3 flex-shrink-0" />
            </a>
          )}
        </div>

        <button
          onClick={() => onClose(toast.id)}
          className="flex-shrink-0 text-gray-400 hover:text-white transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
