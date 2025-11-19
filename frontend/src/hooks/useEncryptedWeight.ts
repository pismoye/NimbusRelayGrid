import { useState, useEffect, useCallback } from 'react';
import { useAccount } from 'wagmi';
import { CONTRACT_ADDRESS } from '../lib/constants';
import { ensureFheInstance, encryptDirection } from '../lib/fhe';

export function useEncryptedWeight() {
    const { address, isConnected } = useAccount();
    const [isReady, setIsReady] = useState(false);
    const [isInitializing, setIsInitializing] = useState(false);

    useEffect(() => {
        // Only initialize FHE SDK when wallet is connected
        if (!isConnected) {
            setIsReady(false);
            setIsInitializing(false);
            return;
        }

        // Don't initialize if already ready or currently initializing
        if (isReady || isInitializing) {
            return;
        }

        const init = async () => {
            try {
                console.log('[FHE] Starting initialization...');
                setIsInitializing(true);
                await ensureFheInstance();
                console.log('[FHE] Initialization successful');
                setIsReady(true);
            } catch (error) {
                console.error('[FHE] Initialization failed:', error);
                setIsReady(false);
            } finally {
                setIsInitializing(false);
            }
        };

        init();
    }, [isConnected, isReady, isInitializing]);

    const encryptWeight = useCallback(
        async (value: number | bigint) => {
            if (!address) {
                throw new Error('Wallet not connected');
            }
            if (!isReady) {
                throw new Error('FHE SDK not ready. Please wait for initialization.');
            }
            const normalized = typeof value === 'bigint' ? value : BigInt(value);
            return encryptDirection({
                contractAddress: CONTRACT_ADDRESS,
                userAddress: address,
                value: normalized,
            });
        },
        [address, isReady]
    );

    return { encryptWeight, isReady };
}
