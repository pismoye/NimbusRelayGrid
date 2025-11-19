import { useEffect, useRef } from 'react';
import { useWaitForTransactionReceipt } from 'wagmi';
import { useToast } from '../components/ToastContainer';

interface UseTransactionToastOptions {
  hash: `0x${string}` | undefined;
  pendingMessage?: string;
  successMessage?: string;
  errorMessage?: string;
  onSuccess?: () => void;
  onError?: (error: Error) => void;
}

export function useTransactionToast({
  hash,
  pendingMessage = 'Transaction submitted',
  successMessage = 'Transaction confirmed',
  errorMessage = 'Transaction failed',
  onSuccess,
  onError,
}: UseTransactionToastOptions) {
  const { addToast } = useToast();
  const previousHashRef = useRef<string | undefined>(undefined);
  const hasShownSuccessRef = useRef(false);
  const hasShownErrorRef = useRef(false);

  const { isLoading, isSuccess, isError, error } = useWaitForTransactionReceipt({
    hash,
  });

  // Reset flags when hash changes
  useEffect(() => {
    if (hash !== previousHashRef.current) {
      hasShownSuccessRef.current = false;
      hasShownErrorRef.current = false;
    }
  }, [hash]);

  // Show pending toast when transaction is submitted
  useEffect(() => {
    if (hash && hash !== previousHashRef.current) {
      previousHashRef.current = hash;
      addToast({
        type: 'pending',
        title: 'Transaction Pending',
        message: pendingMessage,
        hash,
        autoClose: false,
      });
    }
  }, [hash, pendingMessage, addToast]);

  // Show success toast when transaction is confirmed
  useEffect(() => {
    if (isSuccess && hash && !hasShownSuccessRef.current) {
      hasShownSuccessRef.current = true;
      addToast({
        type: 'success',
        title: 'Transaction Confirmed',
        message: successMessage,
        hash,
        autoClose: true,
      });
      onSuccess?.();
    }
  }, [isSuccess, hash, successMessage, addToast, onSuccess]);

  // Show error toast when transaction fails
  useEffect(() => {
    if (isError && hash && !hasShownErrorRef.current) {
      hasShownErrorRef.current = true;
      addToast({
        type: 'error',
        title: 'Transaction Failed',
        message: error?.message || errorMessage,
        hash,
        autoClose: true,
      });
      onError?.(error as Error);
    }
  }, [isError, hash, error, errorMessage, addToast, onError]);

  return {
    isLoading,
    isSuccess,
    isError,
    error,
  };
}
