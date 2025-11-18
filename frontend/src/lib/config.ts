import { getDefaultConfig } from '@rainbow-me/rainbowkit';
import { sepolia } from 'wagmi/chains';
import { http } from 'wagmi';

export const config = getDefaultConfig({
    appName: 'Nimbus Relay Grid',
    projectId: 'YOUR_PROJECT_ID', // User should replace this
    chains: [sepolia],
    transports: {
        [sepolia.id]: http(),
    },
});
