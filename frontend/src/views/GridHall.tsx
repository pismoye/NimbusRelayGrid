import { useState } from 'react';
import { useGridIds } from '../hooks/useGrids';
import GridCard from '../components/GridCard';
import { Plus } from 'lucide-react';
import CreateGridDrawer from '../components/CreateGridDrawer';

export default function GridHall() {
    const { data: gridIds, isLoading } = useGridIds();
    const [isCreateOpen, setIsCreateOpen] = useState(false);

    return (
        <div>
            <div className="flex items-center justify-between mb-8">
                <div>
                    <h1 className="text-4xl font-bold mb-2">Grid Hall</h1>
                    <p className="text-gray-400">Join active prediction grids or create your own.</p>
                </div>
                <button
                    onClick={() => setIsCreateOpen(true)}
                    className="bg-cyber-primary text-white px-6 py-3 rounded-lg font-bold hover:bg-cyber-primary/90 transition-colors flex items-center gap-2 shadow-[0_0_20px_-5px_#FF8C42]"
                >
                    <Plus className="w-5 h-5" />
                    CREATE GRID
                </button>
            </div>

            {isLoading ? (
                <div className="text-center py-20 text-gray-500 animate-pulse">Loading grids...</div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {gridIds && (gridIds as string[]).length > 0 ? (
                        (gridIds as string[]).map((id) => (
                            <GridCard key={id} gridId={id} />
                        ))
                    ) : (
                        <div className="col-span-full text-center py-20 bg-cyber-card/50 rounded-xl border border-white/5">
                            <p className="text-gray-400">No grids found. Be the first to create one!</p>
                        </div>
                    )}
                </div>
            )}

            {isCreateOpen && <CreateGridDrawer onClose={() => setIsCreateOpen(false)} />}
        </div>
    );
}
