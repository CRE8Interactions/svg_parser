'use client'
import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";
import { useActions } from "../ActionsProvider2/ActionsProvider";
import MapBackground from "@/components/MapBackground";
import Section from "./Section/Section";
// import map from "./map.svg"
export default function SeatMap({
    data,
    setData,
    background,
    mapDisplay,
}) {

    const { svgRef, setScale, zoomRef } = useActions();
    const viewBox = mapDisplay?.viewBox ?? "0 0 3000 2250";
    const svgBackground = mapDisplay?.svgBackground ?? null;
    // If anything changes in the map, this triggers
    const transformed = (_, newScale) => {
        setScale(newScale.scale);
    };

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
                    <g className='polygons'>
                        {data && Object.values(data.sections).map((section) => (
                            <Section data={data} section={section} key={section.sectionId} />
                        ))}
                    </g>
                </svg>
            </TransformComponent>
        </TransformWrapper>
    )
}