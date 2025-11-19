import { useReadContract } from 'wagmi';
import { CONTRACT_ADDRESS } from '../lib/constants';
import NimbusRelayGridABI from '../abi/NimbusRelayGrid.json';

export function useGridIds() {
    return useReadContract({
        address: CONTRACT_ADDRESS,
        abi: NimbusRelayGridABI.abi,
        functionName: 'listGridIds',
    });
}

export function useGrid(gridId: string) {
    return useReadContract({
        address: CONTRACT_ADDRESS,
        abi: NimbusRelayGridABI.abi,
        functionName: 'getGrid',
        args: [gridId],
    });
}
