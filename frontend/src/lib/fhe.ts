import { bytesToHex, getAddress } from 'viem';

type ClearValue = string | number | bigint;

type PublicDecryptPayload = {
    clearValues?: Record<string, ClearValue>;
    values?: Record<string, ClearValue>;
    abiEncodedClearValues?: `0x${string}`;
    abiEncoded?: `0x${string}`;
    decryptionProof?: `0x${string}`;
    proof?: `0x${string}`;
};

type EncryptedInput = {
    add64: (value: bigint) => void;
    encrypt: () => Promise<{ handles: Uint8Array[]; inputProof: Uint8Array }>;
};

type RelayerInstance = {
    createEncryptedInput: (contractAddress: string, userAddress: string) => EncryptedInput;
    publicDecrypt: (handles: readonly `0x${string}`[]) => Promise<PublicDecryptPayload>;
};

type RelayerSdkModule = {
    initSDK: () => Promise<void>;
    createInstance: (config: Record<string, unknown>) => Promise<RelayerInstance>;
    SepoliaConfig: Record<string, unknown>;
};

declare global {
    interface Window {
        RelayerSDK?: RelayerSdkModule;
        relayerSDK?: RelayerSdkModule;
        ethereum?: unknown;
        okxwallet?: { provider?: unknown } & Record<string, unknown>;
    }
}

let fheInstance: RelayerInstance | null = null;
let initPromise: Promise<RelayerInstance> | null = null;

export function isFheReady(): boolean {
    return fheInstance !== null;
}

export function resetFheInstance(): void {
    fheInstance = null;
    initPromise = null;
}

function getSdk(): RelayerSdkModule {
    if (typeof window === 'undefined') {
        throw new Error('FHE SDK requires browser environment');
    }

    const sdk = window.RelayerSDK || window.relayerSDK;
    if (!sdk) {
        throw new Error('Relayer SDK not loaded. Check index.html script tag.');
    }
    return sdk;
}

function getProvider(): unknown {
    if (typeof window === 'undefined') return null;
    return window.ethereum || window.okxwallet?.provider || window.okxwallet || null;
}

export async function ensureFheInstance(): Promise<RelayerInstance> {
    if (fheInstance) {
        console.log('[FHE] Instance already exists, reusing...');
        return fheInstance;
    }
    if (initPromise) {
        console.log('[FHE] Initialization in progress, waiting...');
        return initPromise;
    }

    initPromise = (async () => {
        try {
            console.log('[FHE] Step 1: Getting provider...');
            const provider = getProvider();
            if (!provider) {
                throw new Error('No wallet provider found (window.ethereum missing)');
            }
            console.log('[FHE] Step 2: Provider found:', typeof provider);

            console.log('[FHE] Step 3: Getting SDK...');
            const sdk = getSdk();
            console.log('[FHE] Step 4: SDK found, checking components...');
            const { initSDK, createInstance, SepoliaConfig } = sdk;
            console.log('[FHE] Step 5: SDK components:', {
                hasInitSDK: typeof initSDK === 'function',
                hasCreateInstance: typeof createInstance === 'function',
                hasSepoliaConfig: !!SepoliaConfig,
            });

            console.log('[FHE] Step 6: Calling initSDK()...');
            await initSDK();
            console.log('[FHE] Step 7: initSDK() completed successfully');

            console.log('[FHE] Step 8: Creating instance with config...');
            console.log('[FHE] Config being used:', {
                hasSepoliaConfig: !!SepoliaConfig,
                sepoliaConfigKeys: Object.keys(SepoliaConfig || {}),
                hasProvider: !!provider,
                providerType: typeof provider,
            });

            // Add timeout to detect if createInstance hangs
            const instancePromise = createInstance({
                ...SepoliaConfig,
                network: provider,
            });

            // Log progress every 2 seconds
            const progressInterval = setInterval(() => {
                console.log('[FHE] Still waiting for createInstance() to complete...');
            }, 2000);

            try {
                fheInstance = await instancePromise;
                clearInterval(progressInterval);
                console.log('[FHE] Step 9: Instance created successfully');
            } catch (err) {
                clearInterval(progressInterval);
                throw err;
            }

            return fheInstance;
        } catch (err) {
            console.error('[FHE] Error during initialization:', err);
            fheInstance = null;
            initPromise = null;
            throw err;
        }
    })();

    return initPromise;
}

export async function encryptDirection(params: {
    contractAddress: string;
    userAddress: string;
    value: bigint;
}) {
    const instance = await ensureFheInstance();
    const contract = getAddress(params.contractAddress);
    const input = instance.createEncryptedInput(contract, getAddress(params.userAddress));
    input.add64(params.value);

    const { handles, inputProof } = await input.encrypt();
    if (!handles.length) {
        throw new Error('FHE SDK returned no handles');
    }

    return {
        handle: bytesToHex(handles[0]) as `0x${string}`,
        proof: bytesToHex(inputProof) as `0x${string}`,
    };
}

export async function publicDecryptHandles(handles: readonly `0x${string}`[]) {
    if (!handles.length) {
        throw new Error('No handles to decrypt');
    }

    const instance = await ensureFheInstance();
    const result = await instance.publicDecrypt(handles);

    const clearValueMap = result?.clearValues || result?.values || {};
    const abiEncoded = (result?.abiEncodedClearValues || result?.abiEncoded || '0x') as `0x${string}`;
    const proof = (result?.decryptionProof || result?.proof || '0x') as `0x${string}`;

    const clearValues = handles.map((handle) => {
        const value = clearValueMap?.[handle];
        if (typeof value === 'bigint') return value;
        if (typeof value === 'number') return BigInt(value);
        if (typeof value === 'string') {
            try {
                return BigInt(value);
            } catch {
                return 0n;
            }
        }
        return 0n;
    });

    return {
        abiEncoded,
        proof,
        clearValues,
    };
}
