import { startSeatDrag } from './seatDrag'
import { viewBoxDimensions } from '@/lib/svgMetadata'

export default function MoveAllBackdrop({
    activeMapAction,
    moveAllSeats,
    svgRef,
    setData,
    allSeats,
    onDragEnd,
    viewBox = '0 0 3000 2250',
}) {
    if (activeMapAction !== 5 || !moveAllSeats) return null;

    const { x, y, width, height } = viewBoxDimensions(viewBox);

    const handleMouseDown = (event) => {
        startSeatDrag({
            event,
            svgRef,
            setData,
            seatIds: Object.keys(allSeats),
            allSeats,
            onDragEnd,
        });
    };

    return (
        <rect
            x={x}
            y={y}
            width={width}
            height={height}
            fill="transparent"
            style={{ cursor: 'move', pointerEvents: 'all' }}
            onMouseDown={handleMouseDown}
        />
    );
}
