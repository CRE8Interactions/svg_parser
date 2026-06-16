import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";

import { useActions } from "../ActionsProvider/ActionsProvider";
import MapBackground from "@/components/MapBackground";
import { Sections } from "./Sections";
import { Seats } from "./Seats";
import MoveAllBackdrop from "./MoveAllBackdrop";

export default function SeatMap({
    data,
    setData,
    activeTab,
    background,
    mapDisplay,
    moveAllSeats,
    moveSectionId,
    onDragEnd,
}) {

    const { svgRef, setScale, zoomRef, activeMapAction } = useActions();
    const viewBox = mapDisplay?.viewBox ?? "0 0 3000 2250";
    const svgBackground = mapDisplay?.svgBackground ?? null;
    // If anything changes in the map, this triggers
    const transformed = (_, newScale) => {
        setScale(newScale.scale);
    };
    
    //
    //
    //
    
    // This decides if hover-effects are applied on each given seat
    const shouldSelectSeat = (seat, allAssigned) => {
        console.log("seat: ", seat)
        if (allAssigned) return true;

        if ((activeTab === 'scaling' && seat?.PLFill === undefined) ||
            (activeTab === 'inventory' && seat?.inventoryFill === undefined)) {
            return true;
        }

        return false;
    };

    return (
        <TransformWrapper
            ref={zoomRef}
            initialScale={1}
            minScale={1}
            maxScale={10}
            doubleClick={{ disabled: true }}
            wheel={{ step: 0.2 }}
            panning={{ disabled: activeMapAction === 5, velocityDisabled: true }}
            onTransformed={transformed}
            centerOnInit={true}
        >
            <TransformComponent>
                <svg
                    ref={svgRef}
                    id='primary-svg'
                    data-component='svg'
                    aria-hidden='true'
                    viewBox={viewBox}
                    className="map_svg"
                    style={background ? { backgroundImage: `url(${background})` } : undefined}
                >
                    {!background && svgBackground && (
                        <MapBackground svgBackground={svgBackground} />
                    )}
                    <Seats
                        data={data}
                        setData={setData}
                        activeTab={activeTab}
                        shouldSelectSeat={shouldSelectSeat}
                        activeMapAction={activeMapAction}
                        moveAllSeats={moveAllSeats}
                        moveSectionId={moveSectionId}
                        onDragEnd={onDragEnd}
                    />
                    <Sections
                        data={data}
                        setData={setData}
                        activeTab={activeTab}
                        shouldSelectSeat={shouldSelectSeat}
                        activeMapAction={activeMapAction}
                        svgRef={svgRef}
                        moveSectionId={moveSectionId}
                        onDragEnd={onDragEnd}
                    />
                    <MoveAllBackdrop
                        activeMapAction={activeMapAction}
                        moveAllSeats={moveAllSeats}
                        svgRef={svgRef}
                        setData={setData}
                        allSeats={data.seats}
                        onDragEnd={onDragEnd}
                        viewBox={viewBox}
                    />
                </svg>
            </TransformComponent>
        </TransformWrapper>
    )
}