'use client'
import { Data, MapDisplay, SectionData } from '@/app/page'
import { Dispatch, SetStateAction, useCallback, useMemo, useState } from 'react'
import { ActionsProvider } from './AdminMap/ActionsProvider/ActionsProvider'
import SeatMap from './AdminMap/SeatMap/SeatMap'

export default function InspectAdminMap({
    result,
    setResult,
    background,
    mapDisplay,
}: {
    result: Data
    setResult: Dispatch<SetStateAction<Data>>
    background: any
    mapDisplay: MapDisplay
}) {
    const activeTab = "scaling"
    const [data, setData] = useState(() => JSON.parse(JSON.stringify(result)))
    const [moveAllSeats, setMoveAllSeats] = useState(false)
    const [moveSectionId, setMoveSectionId] = useState('')

    const sectionOptions = useMemo(() => {
        return (Object.values(data.sections) as SectionData[])
            .sort((a, b) =>
                String(a.sectionNumber).localeCompare(String(b.sectionNumber), undefined, {
                    numeric: true,
                })
            )
            .map((section) => ({
                id: section.sectionId,
                label: section.sectionName || section.sectionNumber,
            }));
    }, [data.sections])

    const handleDragEnd = useCallback(() => {
        setData((current: Data) => {
            setResult(JSON.parse(JSON.stringify(current)))
            return current
        })
    }, [setResult])

    return (
        <div className='max-w-5xl w-full flex flex-col gap-4'>
            <div className="flex flex-col items-center gap-3">
                <p className="text-sm text-zinc-400 text-center">
                    Use the move tool (bottom-right toolbar) to drag seats into place.
                    Hold Shift while dragging to move an entire row.
                </p>
                <label className="flex items-center gap-2 text-sm text-zinc-300 cursor-pointer">
                    <input
                        type="checkbox"
                        checked={moveAllSeats}
                        onChange={(e) => {
                            setMoveAllSeats(e.target.checked)
                            if (e.target.checked) setMoveSectionId('')
                        }}
                        className="checkbox checkbox-sm checkbox-primary"
                    />
                    Move all seats together
                </label>
                <label className="flex items-center gap-2 text-sm text-zinc-300">
                    <span>Move section:</span>
                    <select
                        value={moveSectionId}
                        onChange={(e) => {
                            setMoveSectionId(e.target.value)
                            if (e.target.value) setMoveAllSeats(false)
                        }}
                        className="select select-sm select-bordered bg-neutral-900 text-zinc-200 max-w-xs"
                    >
                        <option value="">Select a section</option>
                        {sectionOptions.map((section) => (
                            <option key={section.id} value={section.id}>
                                Section {section.label}
                            </option>
                        ))}
                    </select>
                </label>
            </div>
            <ActionsProvider
                data={data}
                setData={setData}
                activeTab={activeTab}
            >
                <SeatMap
                    data={data}
                    setData={setData}
                    activeTab={activeTab}
                    background={background}
                    mapDisplay={mapDisplay}
                    moveAllSeats={moveAllSeats}
                    moveSectionId={moveSectionId}
                    onDragEnd={handleDragEnd}
                />
            </ActionsProvider>
        </div>
    )
}
