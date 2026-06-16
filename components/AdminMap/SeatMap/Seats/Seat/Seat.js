import { getSeatIdsToMove, startSectionDrag, startSeatDrag } from '../../seatDrag'

export default function Seat({
    selectSeat,
    seat,
    fill,
    activeMapAction,
    svgRef,
    setData,
    rowSeatIds,
    allSeats,
    moveAllSeats,
    moveSectionId,
    data,
    onDragEnd,
}) {
    const handleMouseDown = (event) => {
        if (activeMapAction !== 5) return;

        if (moveSectionId && seat.sectionId === moveSectionId) {
            startSectionDrag({
                event,
                svgRef,
                setData,
                sectionId: moveSectionId,
                data,
                onDragEnd,
            });
            return;
        }

        const seatIdsToMove = getSeatIdsToMove({
            moveAllSeats,
            shiftKey: event.shiftKey,
            seatId: seat.seatId,
            rowSeatIds,
            allSeats,
        });

        startSeatDrag({
            event,
            svgRef,
            setData,
            seatIds: seatIdsToMove,
            allSeats,
            onDragEnd,
        });
    };

    const isMoveMode = activeMapAction === 5;

    return (
        <rect
            id={seat.seatId}
            className='seat'
            x={seat.cx}
            y={seat.cy}
            rx={20}
            ry={20}
            width={seat.w}
            height={seat.h}
            filter={seat?.filter}
            onClick={() => !isMoveMode && selectSeat(seat.seatId)}
            onMouseDown={handleMouseDown}
            style={{
                ...(fill && { fill }),
                ...([1, 2, 4].includes(activeMapAction) && { pointerEvents: 'none' }),
                ...(isMoveMode && { cursor: 'move', pointerEvents: 'all' }),
            }}
        ></rect>
    )
}
