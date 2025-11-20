import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useGrid } from '../hooks/useGrids';
import { useAccount, useWriteContract } from 'wagmi';
import { formatEther } from 'viem';
import { Clock, Trophy, ShieldAlert, CheckCircle2, Loader2, Download, FileText } from 'lucide-react';
import LaneCard from '../components/LaneCard';
import { useEncryptedWeight } from '../hooks/useEncryptedWeight';
import { CONTRACT_ADDRESS } from '../lib/constants';
import NimbusRelayGridABI from '../abi/NimbusRelayGrid.json';
import { publicDecryptHandles } from '../lib/fhe';
import { useTransactionToast } from '../hooks/useTransactionToast';
import type { GridResult } from '../types/grid';

const ZERO_BYTES32 = '0x0000000000000000000000000000000000000000000000000000000000000000';

export default function GridDetails() {
    const { id } = useParams<{ id: string }>();
    const { data: grid, isLoading } = useGrid(id!);
    const { address } = useAccount();
    const { encryptWeight, isReady: isFheReady } = useEncryptedWeight();

    const [selectedLane, setSelectedLane] = useState<number | null>(null);
    const [weight, setWeight] = useState<number>(10);
    const [isEncrypting, setIsEncrypting] = useState(false);
    const [decryptionTotals, setDecryptionTotals] = useState('');
    const [decryptionProof, setDecryptionProof] = useState('');
    const [isDecrypting, setIsDecrypting] = useState(false);
    const [renderTimestamp] = useState(() => Date.now());

    const { writeContract, data: hash, isPending } = useWriteContract();
    const { isLoading: isConfirming } = useTransactionToast({
        hash,
        pendingMessage: 'Processing transaction...',
        successMessage: 'Transaction confirmed!',
        errorMessage: 'Transaction failed',
        onSuccess: () => {
            setTimeout(() => {
                window.location.reload();
            }, 2000);
        },
    });

    if (isLoading || !grid) return <div className="text-center py-20 text-cyber-primary animate-pulse">Loading Grid...</div>;

    const gridData = grid as GridResult;
    const gridId = gridData[1];
    const trackLabel = gridData[2];
    const entryFee = gridData[4];
    const lockTime = gridData[5];
    const prizePool = gridData[6];
    const cancelled = gridData[7];
    const settled = gridData[8];
    const pushAll = gridData[9];
    const revealPending = gridData[10];
    const exposuresReady = gridData[11];
    const winningLane = gridData[12];
    const winnerCount = gridData[13];
    const revealedExposure = gridData[14];
    const picks = gridData[15];
    const entrants = gridData[16];
    const revealHandles = gridData[17];

    const lockTimestamp = Number(lockTime) * 1000;
    const isLocked = renderTimestamp >= lockTimestamp;
    const normalizedEntrants = entrants.map((entry) => entry.toLowerCase());
    const normalizedAddress = address?.toLowerCase() ?? '';
    const isParticipant = normalizedAddress ? normalizedEntrants.includes(normalizedAddress) : false;
    const sanitizedHandles = (revealHandles ?? []).filter(
        (handle) => handle && handle !== ZERO_BYTES32
    ) as `0x${string}`[];
    const laneLabels = ['Blaze', 'Anchor', 'Photo'];
    const winningLaneLabel = settled && Number(winningLane) <= 2 ? laneLabels[Number(winningLane)] : 'TBD';
    const handlesAvailable = sanitizedHandles.length > 0;

    // Actions
    const handleEnter = async () => {
        if (selectedLane === null || !address) return;
        if (!isFheReady) {
            alert("FHE SDK not ready. Please wait for initialization.");
            return;
        }

        try {
            setIsEncrypting(true);
            const encrypted = await encryptWeight(weight);
            setIsEncrypting(false);

            writeContract({
                address: CONTRACT_ADDRESS,
                abi: NimbusRelayGridABI.abi,
                functionName: 'enterReplicaGrid',
                args: [gridId, selectedLane, encrypted.handle, encrypted.proof],
                value: entryFee,
            });
        } catch (e) {
            console.error(e);
            setIsEncrypting(false);
            alert("Encryption failed. Make sure you are on the correct network.");
        }
    };

    const handleReveal = () => {
        writeContract({
            address: CONTRACT_ADDRESS,
            abi: NimbusRelayGridABI.abi,
            functionName: 'requestReplicaExposureReveal',
            args: [gridId],
        });
    };

    const handleDecrypt = async () => {
        if (!handlesAvailable) {
            alert("No handles available yet. Trigger a reveal request first.");
            return;
        }
        try {
            setIsDecrypting(true);
            const { abiEncoded, proof } = await publicDecryptHandles(sanitizedHandles);
            setDecryptionTotals(abiEncoded);
            setDecryptionProof(proof);
        } catch (error) {
            console.error(error);
            alert("Failed to decrypt handles. Check browser console for details.");
        } finally {
            setIsDecrypting(false);
        }
    };

    const handleSubmitReveal = () => {
        if (!decryptionTotals || !decryptionProof) {
            alert("Missing decryption payload or proof.");
            return;
        }

        writeContract({
            address: CONTRACT_ADDRESS,
            abi: NimbusRelayGridABI.abi,
            functionName: 'submitReplicaExposureReveal',
            args: [gridId, decryptionTotals as `0x${string}`, decryptionProof as `0x${string}`],
        });
    };

    const handleSettle = () => {
        writeContract({
            address: CONTRACT_ADDRESS,
            abi: NimbusRelayGridABI.abi,
            functionName: 'settleReplicaGrid',
            args: [gridId],
        });
    };

    const handleClaimPrize = () => {
        writeContract({
            address: CONTRACT_ADDRESS,
            abi: NimbusRelayGridABI.abi,
            functionName: 'claimReplicaPrize',
            args: [gridId],
        });
    };

    const handleClaimRefund = () => {
        writeContract({
            address: CONTRACT_ADDRESS,
            abi: NimbusRelayGridABI.abi,
            functionName: 'claimReplicaRefund',
            args: [gridId],
        });
    };

    const showRevealControls = revealPending || handlesAvailable;
    const showClaimPrize = settled && !pushAll && !cancelled && isParticipant;
    const showClaimRefund = (pushAll || cancelled) && isParticipant;

    return (
        <div className="max-w-4xl mx-auto">
            {/* Header */}
            <div className="mb-8">
                <div className="flex items-center gap-4 mb-2">
                    <h1 className="text-4xl font-bold">{trackLabel}</h1>
                    {cancelled && <span className="px-3 py-1 bg-red-500/20 text-red-500 rounded-full text-sm font-bold">CANCELLED</span>}
                    {settled && <span className="px-3 py-1 bg-blue-500/20 text-blue-500 rounded-full text-sm font-bold">SETTLED</span>}
                    {!cancelled && !settled && isLocked && <span className="px-3 py-1 bg-gray-500/20 text-gray-400 rounded-full text-sm font-bold">LOCKED</span>}
                </div>
                <p className="text-gray-400 font-mono">ID: {gridId}</p>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
                <div className="bg-cyber-card border border-white/10 p-4 rounded-xl flex items-center gap-3">
                    <div className="p-3 bg-cyber-primary/10 rounded-lg">
                        <Trophy className="w-6 h-6 text-cyber-primary" />
                    </div>
                    <div>
                        <p className="text-sm text-gray-400">Prize Pool</p>
                        <p className="text-xl font-bold">{formatEther(prizePool)} ETH</p>
                    </div>
                </div>
                <div className="bg-cyber-card border border-white/10 p-4 rounded-xl flex items-center gap-3">
                    <div className="p-3 bg-cyber-accent/10 rounded-lg">
                        <Clock className="w-6 h-6 text-cyber-accent" />
                    </div>
                    <div>
                        <p className="text-sm text-gray-400">Lock Time</p>
                        <p className="text-xl font-bold">{new Date(Number(lockTime) * 1000).toLocaleTimeString()}</p>
                    </div>
                </div>
                <div className="bg-cyber-card border border-white/10 p-4 rounded-xl flex items-center gap-3">
                    <div className="p-3 bg-cyber-result/10 rounded-lg">
                        <ShieldAlert className="w-6 h-6 text-cyber-result" />
                    </div>
                    <div>
                        <p className="text-sm text-gray-400">Entry Fee</p>
                        <p className="text-xl font-bold">{formatEther(entryFee)} ETH</p>
                    </div>
                </div>
            </div>

            {/* Lanes */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                {['Blaze', 'Anchor', 'Photo'].map((name, index) => (
                    <LaneCard
                        key={name}
                        name={name}
                        index={index}
                        picks={Number(picks[index])}
                        exposure={Number(revealedExposure[index])}
                        isRevealed={exposuresReady}
                        isSelected={selectedLane === index}
                        onSelect={() => setSelectedLane(index)}
                        disabled={isLocked || isParticipant || cancelled || settled || !isFheReady}
                    />
                ))}
            </div>

            {/* Action Panel */}
            <div className="bg-cyber-card border border-white/10 rounded-xl p-6 shadow-[0_0_50px_-20px_rgba(3,9,26,0.8)]">
                {!isLocked && !isParticipant && !cancelled && (
                    <div>
                        <h3 className="text-xl font-bold mb-4">Enter Grid</h3>
                        <div className="flex flex-col md:flex-row items-center gap-4">
                            <div className="flex-1 w-full">
                                <label className="block text-sm text-gray-400 mb-2">Confidence Weight (Encrypted)</label>
                                <input
                                    type="range"
                                    min="1"
                                    max="100"
                                    value={weight}
                                    onChange={(e) => setWeight(Number(e.target.value))}
                                    className="w-full accent-cyber-primary h-2 bg-white/10 rounded-lg appearance-none cursor-pointer"
                                />
                                <div className="flex justify-between text-sm mt-2 font-mono">
                                    <span>1 (Low)</span>
                                    <span className="text-cyber-primary font-bold text-lg">{weight}</span>
                                    <span>100 (High)</span>
                                </div>
                            </div>
                            <button
                                onClick={handleEnter}
                                disabled={selectedLane === null || isPending || isConfirming || isEncrypting || !isFheReady}
                                className="w-full md:w-auto bg-cyber-primary text-white px-8 py-4 rounded-lg font-bold hover:bg-cyber-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed min-w-[200px] flex justify-center items-center"
                            >
                                {isEncrypting ? 'Encrypting...' : isPending || isConfirming ? <Loader2 className="animate-spin" /> : 'ENTER RACE'}
                            </button>
                        </div>
                        {!isFheReady && address && (
                            <p className="text-xs text-yellow-400 font-mono mt-2">⏳ Initializing FHE SDK... This may take a few seconds.</p>
                        )}
                        {!address && (
                            <p className="text-xs text-gray-400 font-mono mt-2">👆 Please connect your wallet to participate</p>
                        )}
                    </div>
                )}

                {isParticipant && !settled && (
                    <div className="text-center py-4">
                        <CheckCircle2 className="w-12 h-12 text-green-500 mx-auto mb-2" />
                        <h3 className="text-xl font-bold text-green-500">You have entered this race!</h3>
                        <p className="text-gray-400">Wait for the grid to lock and settle.</p>
                    </div>
                )}

                {isLocked && !settled && !revealPending && !exposuresReady && (
                    <div className="text-center py-4">
                        <h3 className="text-xl font-bold mb-2">Race Locked</h3>
                        <button
                            onClick={handleReveal}
                            disabled={isPending || isConfirming}
                            className="bg-cyber-reveal text-black px-6 py-3 rounded-lg font-bold hover:bg-cyber-reveal/90 transition-colors"
                        >
                            REQUEST REVEAL
                        </button>
                    </div>
                )}

                {showRevealControls && (
                    <div className="mt-6 border border-white/10 rounded-lg p-4 bg-cyber-card/70">
                        <div className="flex items-center gap-3 mb-4">
                            <FileText className="w-6 h-6 text-cyber-reveal" />
                            <div>
                                <h4 className="text-lg font-bold text-cyber-reveal">Exposure Reveal</h4>
                                <p className="text-sm text-gray-400">
                                    Copy handles, decrypt via fhEVM SDK, then submit abi-encoded totals + proof.
                                </p>
                            </div>
                        </div>

                        <div className="bg-black/40 rounded-lg p-3 text-xs font-mono text-gray-300 space-y-1 mb-4">
                            {handlesAvailable ? (
                                sanitizedHandles.map((handle) => (
                                    <div key={handle} className="break-all">{handle}</div>
                                ))
                            ) : (
                                <p>No handles yet. Request reveal to generate them.</p>
                            )}
                        </div>

                        <div className="grid gap-4 md:grid-cols-2 mb-4">
                            <div>
                                <label className="text-sm text-gray-400 mb-1 block">ABI Encoded Totals (0x...)</label>
                                <textarea
                                    value={decryptionTotals}
                                    onChange={(e) => setDecryptionTotals(e.target.value)}
                                    className="w-full h-24 bg-black/40 border border-white/10 rounded-lg p-3 text-xs font-mono focus:outline-none focus:border-cyber-reveal"
                                    placeholder="0x..."
                                />
                            </div>
                            <div>
                                <label className="text-sm text-gray-400 mb-1 block">Decryption Proof (0x...)</label>
                                <textarea
                                    value={decryptionProof}
                                    onChange={(e) => setDecryptionProof(e.target.value)}
                                    className="w-full h-24 bg-black/40 border border-white/10 rounded-lg p-3 text-xs font-mono focus:outline-none focus:border-cyber-reveal"
                                    placeholder="0x..."
                                />
                            </div>
                        </div>

                        <div className="flex flex-col md:flex-row gap-3">
                            <button
                                onClick={handleDecrypt}
                                disabled={!handlesAvailable || isDecrypting || isPending || isConfirming}
                                className="flex-1 bg-cyber-reveal text-black px-4 py-3 rounded-lg font-bold hover:bg-cyber-reveal/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                            >
                                {isDecrypting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Download className="w-5 h-5" />}
                                DECRYPT WITH SDK
                            </button>
                            <button
                                onClick={handleSubmitReveal}
                                disabled={!decryptionTotals || !decryptionProof || isPending || isConfirming}
                                className="flex-1 bg-cyber-primary text-white px-4 py-3 rounded-lg font-bold hover:bg-cyber-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                SUBMIT REVEAL PROOF
                            </button>
                        </div>
                    </div>
                )}

                {exposuresReady && !settled && (
                    <div className="text-center py-4">
                        <h3 className="text-xl font-bold mb-2">Exposures Revealed</h3>
                        <button
                            onClick={handleSettle}
                            disabled={isPending || isConfirming}
                            className="bg-cyber-result text-black px-6 py-3 rounded-lg font-bold hover:bg-cyber-result/90 transition-colors"
                        >
                            SETTLE RACE
                        </button>
                    </div>
                )}

                {settled && (
                    <div className="text-center py-4">
                        <h3 className="text-2xl font-bold mb-2">
                            Winner: <span className="text-cyber-primary">{winningLaneLabel}</span>
                        </h3>
                        {pushAll ? (
                            <div className="text-cyber-push font-bold">PUSH - No winners, refund available</div>
                        ) : (
                            <div className="text-gray-400">{winnerCount.toString()} Winners share the pot</div>
                        )}

                        <div className="mt-4 flex flex-col md:flex-row gap-3 justify-center">
                            {showClaimPrize && (
                                <button
                                    onClick={handleClaimPrize}
                                    disabled={isPending || isConfirming}
                                    className="bg-green-500 text-white px-6 py-3 rounded-lg font-bold hover:bg-green-600 transition-colors disabled:opacity-50"
                                >
                                    CLAIM PRIZE
                                </button>
                            )}
                            {showClaimRefund && (
                                <button
                                    onClick={handleClaimRefund}
                                    disabled={isPending || isConfirming}
                                    className="bg-cyber-cancel text-white px-6 py-3 rounded-lg font-bold hover:bg-cyber-cancel/90 transition-colors disabled:opacity-50"
                                >
                                    CLAIM REFUND
                                </button>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
 
