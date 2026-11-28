import { Layer, Line } from 'react-konva';

// 磁吸对齐辅助线层：蓝色虚线，覆盖在主图层之上，不响应指针事件。
export default function GuideLayer({ guides }) {
  if (!Array.isArray(guides) || guides.length === 0) return null;

  return (
    <Layer listening={false}>
      {guides.map((guide, index) =>
        guide.orientation === 'vertical' ? (
          <Line
            key={`v-${index}`}
            points={[guide.x, guide.y1, guide.x, guide.y2]}
            stroke="#38bdf8"
            strokeWidth={1}
            dash={[4, 4]}
          />
        ) : (
          <Line
            key={`h-${index}`}
            points={[guide.x1, guide.y, guide.x2, guide.y]}
            stroke="#38bdf8"
            strokeWidth={1}
            dash={[4, 4]}
          />
        )
      )}
    </Layer>
  );
}
