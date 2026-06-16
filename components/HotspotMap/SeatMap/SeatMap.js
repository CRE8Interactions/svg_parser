import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";

import { useActions } from "../ActionsProvider/ActionsProvider";
import MapBackground from "@/components/MapBackground";
import { Sections } from "./Sections";
import { Seats } from "./Seats";
import { useEffect } from "react";

export default function SeatMap({
    data,
    setData,
    activeTab,
    floorsize,
    background,
    mapDisplay,
}) {

    const { svgRef, setScale, zoomRef, activeMapAction, activeSpot, setFloors } = useActions();
    const viewBox = mapDisplay?.viewBox ?? "0 0 3000 2250";
    const svgBackground = mapDisplay?.svgBackground ?? null;
    // If anything changes in the map, this triggers
    const transformed = (_, newScale) => {
        setScale(newScale.scale);
    };

    // This decides if hover-effects are applied on each given seat
    const shouldSelectSeat = (seat, allAssigned) => {
        if (allAssigned) return true;

        if ((activeTab === 'scaling' && seat?.PLFill === undefined) ||
            (activeTab === 'inventory' && seat?.inventoryFill === undefined)) {
            return true;
        }

        return false;
    };

    useEffect(() => {
        setFloors(floorsize);
    }, [floorsize])

    return (
        <TransformWrapper
            ref={zoomRef}
            initialScale={1}
            minScale={1}
            maxScale={10}
            doubleClick={{ disabled: true }}
            wheel={{ step: 0.2 }}
            panning={{ velocityDisabled: true }}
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
                        activeSpot={activeSpot}
                    />
                    <Sections
                        data={data}
                        setData={setData}
                        activeTab={activeTab}
                        shouldSelectSeat={shouldSelectSeat}
                        activeMapAction={activeMapAction}
                        activeSpot={activeSpot}
                    />
                </svg>
            </TransformComponent>
        </TransformWrapper>
    )
}