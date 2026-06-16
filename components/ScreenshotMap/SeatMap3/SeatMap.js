'use client'
import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";
import { useActions } from "../ActionsProvider3/ActionsProvider";
import MapBackground from "@/components/MapBackground";
import { Sections } from "./Sections";
import { Rows } from "./Rows";

export default function SeatMap({
    data,
    selectedIds,
    background,
    mapDisplay,
}) {
    const { svgRef } = useActions();
    const viewBox = mapDisplay?.viewBox ?? "0 0 3000 2250";
    const svgBackground = mapDisplay?.svgBackground ?? null;

    return (
        <TransformWrapper
            initialScale={1}
            minScale={1}
            maxScale={10}
            doubleClick={{ disabled: true }}
            centerOnInit={true}
        >
            <TransformComponent>
                <svg
                    ref={svgRef}
                    id='primary-svg'
                    data-component='svg'
                    aria-hidden='true'
                    viewBox={viewBox}
                    style={background ? { backgroundImage: `url(${background})` } : undefined}
                    className="map_svg"
                >
                    {!background && svgBackground && (
                        <MapBackground svgBackground={svgBackground} />
                    )}
                    <Sections
                        data={data}
                        svgRef={svgRef}
                        selectedIds={selectedIds}
                    />
                    <Rows data={data} svgRef={svgRef} selectedIds={selectedIds} />
                </svg>
            </TransformComponent>
        </TransformWrapper>
    )
}