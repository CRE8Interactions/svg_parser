import { makeAbsolute, parseSVG } from 'svg-path-parser'

export function clientToSvg(svgRef, clientX, clientY) {
    const svg = svgRef?.current;
    if (!svg) return null;

    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;

    const ctm = svg.getScreenCTM();
    if (!ctm) return null;

    return pt.matrixTransform(ctm.inverse());
}

export function translatePath(pathData, dx, dy) {
    if (!pathData) return pathData;

    try {
        const commands = makeAbsolute(parseSVG(pathData));
        return commands
            .map((cmd) => {
                switch (cmd.code) {
                    case 'M':
                        return `M ${cmd.x + dx} ${cmd.y + dy}`;
                    case 'L':
                        return `L ${cmd.x + dx} ${cmd.y + dy}`;
                    case 'C':
                        return `C ${cmd.x1 + dx} ${cmd.y1 + dy} ${cmd.x2 + dx} ${cmd.y2 + dy} ${cmd.x + dx} ${cmd.y + dy}`;
                    case 'Q':
                        return `Q ${cmd.x1 + dx} ${cmd.y1 + dy} ${cmd.x + dx} ${cmd.y + dy}`;
                    case 'H':
                        return `H ${cmd.x + dx}`;
                    case 'V':
                        return `V ${cmd.y + dy}`;
                    case 'A':
                        return `A ${cmd.rx} ${cmd.ry} ${cmd.xAxisRotation} ${cmd.largeArc} ${cmd.sweep} ${cmd.x + dx} ${cmd.y + dy}`;
                    case 'Z':
                        return 'Z';
                    default:
                        return '';
                }
            })
            .join(' ');
    } catch {
        return pathData;
    }
}

export function getSectionSeatIds(data, sectionId) {
    const section = data.sections[sectionId];
    if (!section?.rows?.length) return [];

    return section.rows.flatMap(
        (rowId) => data.rows[rowId]?.seats ?? []
    );
}

export function startSeatDrag({
    event,
    svgRef,
    setData,
    seatIds,
    allSeats,
    onDragEnd,
}) {
    event.preventDefault();
    event.stopPropagation();

    const startPoint = clientToSvg(svgRef, event.clientX, event.clientY);
    if (!startPoint) return;

    const startPositions = {};
    seatIds.forEach((seatId) => {
        const currentSeat = allSeats[seatId];
        if (!currentSeat) return;
        startPositions[seatId] = {
            cx: currentSeat.cx,
            cy: currentSeat.cy,
        };
    });

    const origin = { x: startPoint.x, y: startPoint.y };

    const handleMouseMove = (moveEvent) => {
        const currentPoint = clientToSvg(svgRef, moveEvent.clientX, moveEvent.clientY);
        if (!currentPoint) return;

        const dx = currentPoint.x - origin.x;
        const dy = currentPoint.y - origin.y;

        setData((prev) => {
            const updatedSeats = { ...prev.seats };
            seatIds.forEach((seatId) => {
                const start = startPositions[seatId];
                if (!start) return;
                updatedSeats[seatId] = {
                    ...updatedSeats[seatId],
                    cx: start.cx + dx,
                    cy: start.cy + dy,
                };
            });
            return { ...prev, seats: updatedSeats };
        });
    };

    const handleMouseUp = () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
        onDragEnd?.();
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
}

export function startSectionDrag({
    event,
    svgRef,
    setData,
    sectionId,
    data,
    onDragEnd,
}) {
    event.preventDefault();
    event.stopPropagation();

    const startPoint = clientToSvg(svgRef, event.clientX, event.clientY);
    if (!startPoint) return;

    const section = data.sections[sectionId];
    if (!section) return;

    const seatIds = getSectionSeatIds(data, sectionId);
    const rowIds = section.rows ?? [];

    const startSeats = {};
    seatIds.forEach((seatId) => {
        startSeats[seatId] = {
            cx: data.seats[seatId].cx,
            cy: data.seats[seatId].cy,
        };
    });

    const startRows = {};
    rowIds.forEach((rowId) => {
        if (data.rows[rowId]?.path) {
            startRows[rowId] = data.rows[rowId].path;
        }
    });

    const startSectionPath = section.path;
    const startIdentifierPath = section.identifier?.path;
    const origin = { x: startPoint.x, y: startPoint.y };

    const handleMouseMove = (moveEvent) => {
        const currentPoint = clientToSvg(svgRef, moveEvent.clientX, moveEvent.clientY);
        if (!currentPoint) return;

        const dx = currentPoint.x - origin.x;
        const dy = currentPoint.y - origin.y;

        setData((prev) => {
            const updatedSeats = { ...prev.seats };
            seatIds.forEach((seatId) => {
                const start = startSeats[seatId];
                if (!start) return;
                updatedSeats[seatId] = {
                    ...updatedSeats[seatId],
                    cx: start.cx + dx,
                    cy: start.cy + dy,
                };
            });

            const updatedRows = { ...prev.rows };
            rowIds.forEach((rowId) => {
                if (!startRows[rowId]) return;
                updatedRows[rowId] = {
                    ...updatedRows[rowId],
                    path: translatePath(startRows[rowId], dx, dy),
                };
            });

            const updatedSections = { ...prev.sections };
            updatedSections[sectionId] = {
                ...updatedSections[sectionId],
                path: translatePath(startSectionPath, dx, dy),
                identifier: {
                    ...updatedSections[sectionId].identifier,
                    path: translatePath(startIdentifierPath, dx, dy),
                },
            };

            return {
                ...prev,
                seats: updatedSeats,
                rows: updatedRows,
                sections: updatedSections,
            };
        });
    };

    const handleMouseUp = () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
        onDragEnd?.();
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
}

export function getSeatIdsToMove({ moveAllSeats, shiftKey, seatId, rowSeatIds, allSeats }) {
    if (moveAllSeats) {
        return Object.keys(allSeats);
    }
    if (shiftKey) {
        return rowSeatIds;
    }
    return [seatId];
}
