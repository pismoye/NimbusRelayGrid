import { Link } from 'react-router-dom';
import { useState } from 'react';
import { useGrid } from '../hooks/useGrids';
import { formatEther } from 'viem';
import { Clock, Users, Trophy } from 'lucide-react';
import clsx from 'clsx';
import type { GridResult } from '../types/grid';

export default function GridCard({ gridId }: { gridId: string }) {
    const { data: grid, isLoading } = useGrid(gridId);
    const [renderTimestamp] = useState(() => Date.now());

    if (isLoading || !grid) return <div className="h-64 bg-cyber-card animate-pulse rounded-xl border border-white/5"></div>;

    const gridData = grid as GridResult;
    const trackLabel = gridData[2];
    const lockTime = gridData[5];
    const prizePool = gridData[6];
    const cancelled = gridData[7];
    const settled = gridData[8];
    const entrants = gridData[16];

    const lockTimestamp = Number(lockTime) * 1000;
    const isLocked = renderTimestamp >= lockTimestamp;
    const status = cancelled ? 'CANCELLED' : settled ? 'SETTLED' : isLocked ? 'LOCKED' : 'OPEN';

    const statusColors = {
        OPEN: 'text-cyber-accent border-cyber-accent/20 bg-cyber-accent/10',
        LOCKED: 'text-cyber-locked border-cyber-locked/20 bg-cyber-locked/10',
        SETTLED: 'text-cyber-result border-cyber-result/20 bg-cyber-result/10',
        CANCELLED: 'text-cyber-cancel border-cyber-cancel/20 bg-cyber-cancel/10',
    };

    return (
        <Link to={`/grid/${gridId}`} className="block group">
            <div className="bg-cyber-card border border-white/10 rounded-xl p-6 hover:border-cyber-primary/50 transition-all hover:shadow-[0_0_30px_-10px_rgba(255,140,66,0.3)] relative overflow-hidden">
                <div className="absolute top-0 right-0 p-4">
                    <span className={clsx("px-3 py-1 rounded-full text-xs font-bold border", statusColors[status as keyof typeof statusColors])}>
                        {status}
                    </span>
                </div>

                <h3 className="text-2xl font-bold mb-2 group-hover:text-cyber-primary transition-colors">{trackLabel}</h3>
                <p className="text-gray-400 text-sm mb-6 font-mono">ID: {gridId.slice(0, 8)}...</p>

                <div className="grid grid-cols-2 gap-4">
                    <div className="flex items-center gap-2 text-gray-300">
                        <Trophy className="w-4 h-4 text-cyber-primary" />
                        <span className="font-mono">{formatEther(prizePool)} ETH</span>
                    </div>
                    <div className="flex items-center gap-2 text-gray-300">
                        <Users className="w-4 h-4 text-cyber-result" />
                        <span className="font-mono">{entrants.length} Racers</span>
                    </div>
                    <div className="col-span-2 flex items-center gap-2 text-gray-400 text-sm mt-2">
                        <Clock className="w-4 h-4" />
                        <span>Locks in {new Date(Number(lockTime) * 1000).toLocaleString()}</span>
                    </div>
                </div>
            </div>
        </Link>
    );
}
