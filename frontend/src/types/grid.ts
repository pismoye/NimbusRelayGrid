export type GridResult = [
    boolean, // exists
    string, // gridId
    string, // trackLabel
    string, // creator
    bigint, // entryFee
    bigint, // lockTime
    bigint, // prizePool
    boolean, // cancelled
    boolean, // settled
    boolean, // pushAll
    boolean, // revealPending
    boolean, // exposuresReady
    number, // winningLane
    bigint, // winnerCount
    [bigint, bigint, bigint], // revealedExposure
    [bigint, bigint, bigint], // picks
    string[], // entrants
    `0x${string}`[] // revealHandles
];
