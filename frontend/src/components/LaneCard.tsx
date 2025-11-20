import { Users, Lock } from 'lucide-react';
import clsx from 'clsx';

interface LaneCardProps {
    name: string;
    index: number;
    picks: number;
    exposure: number; // revealed exposure
    isRevealed: boolean;
    isSelected: boolean;
    onSelect: () => void;
    disabled: boolean;
}

export default function LaneCard({ name, picks, exposure, isRevealed, isSelected, onSelect, disabled }: LaneCardProps) {
    return (
        <div
            onClick={() => !disabled && onSelect()}
            className={clsx(
                "relative p-6 rounded-xl border-2 transition-all cursor-pointer overflow-hidden group",
                isSelected ? "border-cyber-primary bg-cyber-primary/10 shadow-[0_0_30px_-10px_#FF8C42]" : "border-white/10 bg-cyber-card hover:border-white/30",
                disabled && "opacity-50 cursor-not-allowed"
            )}
        >
            <div className="flex justify-between items-start mb-4">
                <h3 className="text-xl font-bold uppercase tracking-wider">{name}</h3>
                <div className="flex items-center gap-1 text-sm text-gray-400">
                    <Users className="w-4 h-4" />
                    <span>{picks}</span>
                </div>
            </div>

            <div className="space-y-2">
                <div className="flex justify-between text-sm text-gray-400">
                    <span>Exposure</span>
                    {isRevealed ? (
                        <span className="text-cyber-reveal font-mono">{exposure.toString()}</span>
                    ) : (
                        <Lock className="w-4 h-4" />
                    )}
                </div>

                {/* Progress bar for exposure if revealed */}
                <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                    {isRevealed && (
                        <div
                            className="h-full bg-cyber-reveal transition-all duration-1000"
                            style={{ width: `${Math.min(Number(exposure), 100)}%` }} // Assuming exposure is roughly 0-100 or normalized
                        ></div>
                    )}
                </div>
            </div>

            {isSelected && (
                <div className="absolute inset-0 border-2 border-cyber-primary rounded-xl pointer-events-none animate-pulse"></div>
            )}
        </div>
    );
}
