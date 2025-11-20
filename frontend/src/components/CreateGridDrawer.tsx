import { useState } from 'react';
import { useWriteContract } from 'wagmi';
import { parseEther } from 'viem';
import { X, Loader2 } from 'lucide-react';
import { CONTRACT_ADDRESS } from '../lib/constants';
import NimbusRelayGridABI from '../abi/NimbusRelayGrid.json';
import { useTransactionToast } from '../hooks/useTransactionToast';

export default function CreateGridDrawer({ onClose }: { onClose: () => void }) {
    const [gridId, setGridId] = useState('');
    const [trackLabel, setTrackLabel] = useState('');
    const [entryFee, setEntryFee] = useState('0.001');
    const [duration, setDuration] = useState('60'); // minutes

    const { writeContract, data: hash, isPending } = useWriteContract();
    const { isLoading: isConfirming, isSuccess } = useTransactionToast({
        hash,
        pendingMessage: 'Creating grid...',
        successMessage: 'Grid created successfully!',
        errorMessage: 'Failed to create grid',
        onSuccess: () => {
            setTimeout(() => {
                onClose();
                window.location.reload();
            }, 2000);
        },
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        writeContract({
            address: CONTRACT_ADDRESS,
            abi: NimbusRelayGridABI.abi,
            functionName: 'createReplicaGrid',
            args: [gridId, trackLabel, parseEther(entryFee), BigInt(Number(duration) * 60)],
        });
    };

    return (
        <div className="fixed inset-0 z-50 flex justify-end">
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose}></div>
            <div className="relative w-full max-w-md bg-cyber-card border-l border-white/10 h-full p-8 shadow-2xl overflow-y-auto">
                <button onClick={onClose} className="absolute top-6 right-6 text-gray-400 hover:text-white">
                    <X className="w-6 h-6" />
                </button>

                <h2 className="text-3xl font-bold mb-8">Create Grid</h2>

                <form onSubmit={handleSubmit} className="space-y-6">
                    <div>
                        <label className="block text-sm font-medium text-gray-400 mb-2">Grid ID (Unique)</label>
                        <input
                            type="text"
                            value={gridId}
                            onChange={(e) => setGridId(e.target.value)}
                            className="w-full bg-cyber-input border border-white/10 rounded-lg px-4 py-3 focus:border-cyber-primary focus:outline-none transition-colors"
                            placeholder="e.g. neon-race-01"
                            required
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-400 mb-2">Track Label</label>
                        <input
                            type="text"
                            value={trackLabel}
                            onChange={(e) => setTrackLabel(e.target.value)}
                            className="w-full bg-cyber-input border border-white/10 rounded-lg px-4 py-3 focus:border-cyber-primary focus:outline-none transition-colors"
                            placeholder="e.g. Night City Sprint"
                            required
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-400 mb-2">Entry Fee (ETH)</label>
                        <input
                            type="number"
                            step="0.0001"
                            value={entryFee}
                            onChange={(e) => setEntryFee(e.target.value)}
                            className="w-full bg-cyber-input border border-white/10 rounded-lg px-4 py-3 focus:border-cyber-primary focus:outline-none transition-colors"
                            required
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-400 mb-2">Duration (Minutes)</label>
                        <input
                            type="number"
                            value={duration}
                            onChange={(e) => setDuration(e.target.value)}
                            className="w-full bg-cyber-input border border-white/10 rounded-lg px-4 py-3 focus:border-cyber-primary focus:outline-none transition-colors"
                            required
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={isPending || isConfirming}
                        className="w-full bg-cyber-primary text-white font-bold py-4 rounded-lg hover:bg-cyber-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                        {isPending || isConfirming ? (
                            <>
                                <Loader2 className="w-5 h-5 animate-spin" />
                                {isPending ? 'Confirming...' : 'Creating...'}
                            </>
                        ) : (
                            'LAUNCH GRID'
                        )}
                    </button>

                    {isSuccess && (
                        <div className="p-4 bg-green-500/10 border border-green-500/20 text-green-500 rounded-lg text-center">
                            Grid Created Successfully!
                        </div>
                    )}
                </form>
            </div>
        </div>
    );
}
