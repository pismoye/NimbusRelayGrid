const FALLBACK_ADDRESS = '0x0000000000000000000000000000000000000000';
const envAddress = import.meta.env?.VITE_NIMBUS_RELAY_GRID_ADDRESS as string | undefined;

function normalizeAddress(value?: string) {
    if (!value) return FALLBACK_ADDRESS;
    const match = /^0x[a-fA-F0-9]{40}$/.test(value);
    return match ? (value as `0x${string}`) : FALLBACK_ADDRESS;
}

export const CONTRACT_ADDRESS = normalizeAddress(envAddress);
