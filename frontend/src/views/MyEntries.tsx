import { useGridIds, useGrid } from '../hooks/useGrids';
import { useAccount } from 'wagmi';
import GridCard from '../components/GridCard';
import type { GridResult } from '../types/grid';

export default function MyEntries() {
    const { data: gridIds, isLoading } = useGridIds();
    const { address } = useAccount();

    if (isLoading) return <div className="text-center py-20 animate-pulse">Loading...</div>;
    if (!address) return <div className="text-center py-20 text-gray-400">Please connect your wallet to view your entries.</div>;

    return (
        <div>
            <h1 className="text-4xl font-bold mb-8">My Entries</h1>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {gridIds && (gridIds as string[]).length > 0 ? (
                    (gridIds as string[]).map((id) => (
                        <MyEntryCard key={id} gridId={id} userAddress={address} />
                    ))
                ) : (
                    <div className="col-span-full text-center py-20 text-gray-500">No entries found.</div>
                )}
            </div>
        </div>
    );
}

function MyEntryCard({ gridId, userAddress }: { gridId: string, userAddress: string }) {
    const { data: grid } = useGrid(gridId);

    if (!grid) return null;

    const entrants = (grid as GridResult)[16];

    // Case insensitive check just in case
    const isEntrant = entrants.some(entrant => entrant.toLowerCase() === userAddress.toLowerCase());

    if (!isEntrant) return null;

    return <GridCard gridId={gridId} />;
}
