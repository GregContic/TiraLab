
import type { Shot } from "./api";

const COURT = {
  width: 50,
  height: 47,
  hoopY: 5.25,
  keyWidth: 16,
  keyHeight: 19,
  freeThrowRadius: 6,
  restrictedRadius: 4,
  threePointRadius: 23.75,
  threePointSideX: 22,
  threePointSideY: 14,
};

const SCALE = 8.4;
const LEFT = 250;
const BASELINE = 410;

const px = (x: number) => LEFT + x * SCALE;
const py = (y: number) => BASELINE - y * SCALE;

function arcPath(
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number,
  steps = 80
) {
  const points = Array.from({ length: steps + 1 }, (_, i) => {
    const angle =
      startAngle + ((endAngle - startAngle) * i) / steps;

    return [
      px(cx + radius * Math.cos(angle)),
      py(cy + radius * Math.sin(angle)),
    ];
  });

  return points
    .map(([x, y], i) =>
      `${i === 0 ? "M" : "L"} ${x.toFixed(2)} ${y.toFixed(2)}`
    )
    .join(" ");
}

const threePointStart = Math.atan2(
  COURT.threePointSideY - COURT.hoopY,
  COURT.threePointSideX
);

export default function Court({ shots }: { shots: Shot[] }) {
  const threePointArc = arcPath(
    0,
    COURT.hoopY,
    COURT.threePointRadius,
    threePointStart,
    Math.PI - threePointStart
  );

  const restrictedArc = arcPath(
    0,
    COURT.hoopY,
    COURT.restrictedRadius,
    0,
    Math.PI
  );

  return (
    <svg
      viewBox="0 0 500 440"
      className="court"
      role="img"
      aria-label="NBA half-court shot chart"
    >
      {/* Court surface */}
      <rect
        x={px(-25)}
        y={py(47)}
        width={COURT.width * SCALE}
        height={COURT.height * SCALE}
        rx="3"
        className="court-fill"
      />

      {/* Court boundary */}
      <path
        d={`
          M ${px(-25)} ${py(0)}
          L ${px(25)} ${py(0)}
          L ${px(25)} ${py(47)}
          L ${px(-25)} ${py(47)}
          Z
        `}
        className="court-line"
        fill="none"
      />

      {/* Paint / key */}
      <rect
        x={px(-COURT.keyWidth / 2)}
        y={py(COURT.keyHeight)}
        width={COURT.keyWidth * SCALE}
        height={COURT.keyHeight * SCALE}
        className="court-line"
        fill="none"
      />

      {/* Free throw circle */}
      <circle
        cx={px(0)}
        cy={py(COURT.keyHeight)}
        r={COURT.freeThrowRadius * SCALE}
        className="court-line"
        fill="none"
      />

      {/* Restricted area */}
      <path
        d={restrictedArc}
        className="court-line"
        fill="none"
      />

      {/* Three-point arc */}
      <path
        d={threePointArc}
        className="court-line"
        fill="none"
      />

      {/* Three-point straight sides */}
      <path
        d={`
          M ${px(-COURT.threePointSideX)} ${py(0)}
          L ${px(-COURT.threePointSideX)} ${py(COURT.threePointSideY)}
          M ${px(COURT.threePointSideX)} ${py(0)}
          L ${px(COURT.threePointSideX)} ${py(COURT.threePointSideY)}
        `}
        className="court-line"
        fill="none"
      />

      {/* Backboard */}
      <line
        x1={px(-3)}
        y1={py(4)}
        x2={px(3)}
        y2={py(4)}
        className="court-line"
      />

      {/* Hoop */}
      <circle
        cx={px(0)}
        cy={py(COURT.hoopY)}
        r={0.75 * SCALE}
        className="rim"
        fill="none"
      />

      {/* Shot attempts */}
      {shots.map((shot) => (
        <circle
          key={shot.id}
          cx={px(shot.x)}
          cy={py(shot.y)}
          r="3.2"
          className={
            shot.made ? "shot-made" : "shot-missed"
          }
        >
          <title>
            {`${shot.made ? "Made" : "Missed"} ${shot.shot_type} · ${shot.zone}`}
          </title>
        </circle>
      ))}
    </svg>
  );
}
