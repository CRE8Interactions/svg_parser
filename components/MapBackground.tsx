export default function MapBackground({
  svgBackground,
}: {
  svgBackground?: string | null;
}) {
  if (!svgBackground) return null;

  return (
    <g
      className="map-background"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: svgBackground }}
    />
  );
}
