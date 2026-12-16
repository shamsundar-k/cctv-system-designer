import type { LineString, Polygon } from 'geojson';
import type { Map as MapLibreMap } from 'maplibre-gl';
import {
	TerraDraw, TerraDrawCircleMode, TerraDrawLineStringMode, TerraDrawPolygonMode, TerraDrawRenderMode, TerraDrawSelectMode,
	type GeoJSONStoreFeatures, type HexColor, type TerraDrawMouseEvent
} from 'terra-draw';
import { TerraDrawMapLibreGLAdapter } from 'terra-draw-maplibre-gl-adapter';
import type { Zone } from './mock-project';

export const shapeTools = {
	line: {
		label: 'Line',
		instructions: 'Click the start point, then click the end point.',
		icon: 'M5 19 19 5 M3 19a2 2 0 1 0 4 0 2 2 0 1 0-4 0 M17 5a2 2 0 1 0 4 0 2 2 0 1 0-4 0'
	},
	polyline: {
		label: 'Polyline',
		instructions: 'Click at least two points. Press Enter or click the last point again to finish.',
		icon: 'M4 19l5-11 5 6 6-10'
	},
	polygon: {
		label: 'Polygon',
		instructions: 'Click at least three corners. Press Enter or click the first corner again to close the shape.',
		icon: 'M3 9l8-6 9 4 1 10-10 4-8-5z'
	},
	circle: {
		label: 'Circle',
		instructions: 'Click the centre, then the edge. You can also drag out from the centre.',
		icon: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z M12 12h9'
	}
};

export type ShapeTool = keyof typeof shapeTools;
const editablePolygonMode = 'editable-polygon';
const polygonEditPointerDistance = 12;

function validateLine(feature: GeoJSONStoreFeatures, { updateType }: { updateType: string }) {
	if (updateType !== 'finish' || feature.geometry.type !== 'LineString') return { valid: true };
	const points = feature.geometry.coordinates;
	return { valid: points.some(([lng, lat]) => lng !== points[0][0] || lat !== points[0][1]) };
}

class CircleDrawingMode extends TerraDrawCircleMode {
	override onClick(event: TerraDrawMouseEvent) {
		// A second tap has no hover event to update the radius.
		if (event.button === 'left' && this.state === 'drawing') this.onMouseMove(event);
		super.onClick(event);
	}
}

export function createShapeDrawing(
	map: MapLibreMap,
	stage: HTMLElement,
	onFinish: (geometry: LineString | Polygon) => void,
	onEditPolygon: (id: string, geometry: Polygon) => void
) {
	const colors = getComputedStyle(stage);
	const accent = colors.getPropertyValue('--color-accent').trim() as HexColor;
	const outline = colors.getPropertyValue('--color-on-primary').trim() as HexColor;
	const lineStyles = {
		lineStringColor: accent, lineStringWidth: 3,
		closingPointColor: accent, closingPointOutlineColor: outline,
		coordinatePointColor: accent, coordinatePointOutlineColor: outline
	};
	const areaStyles = { fillColor: accent, fillOpacity: 0.22, outlineColor: accent, outlineWidth: 2 };
	const draw = new TerraDraw({
		adapter: new TerraDrawMapLibreGLAdapter({ map, prefixId: 'lab-shape-draft' }),
		modes: [
			new TerraDrawLineStringMode({
				modeName: 'line', finishOnNthCoordinate: 2, keyEvents: null,
				validation: validateLine, showCoordinatePoints: true, styles: lineStyles
			}),
			new TerraDrawLineStringMode({
				modeName: 'polyline', keyEvents: { cancel: null, finish: 'Enter' },
				validation: validateLine, showCoordinatePoints: true, styles: lineStyles
			}),
			new TerraDrawPolygonMode({
				keyEvents: { cancel: null, finish: 'Enter' }, showCoordinatePoints: true,
				styles: { ...areaStyles, closingPointColor: accent, closingPointOutlineColor: outline, coordinatePointColor: accent, coordinatePointOutlineColor: outline }
			}),
			new CircleDrawingMode({
				drawInteraction: 'click-move-or-drag', keyEvents: null, styles: areaStyles,
				validation: ({ properties }, { updateType }) => ({
					valid: updateType !== 'finish' || (typeof properties.radiusKilometers === 'number' && properties.radiusKilometers > 0)
				})
			}),
			new TerraDrawRenderMode({ modeName: editablePolygonMode, styles: {} }),
			new TerraDrawSelectMode({
				flags: { [editablePolygonMode]: { feature: { draggable: true, coordinates: { draggable: true } } } },
				keyEvents: null,
				allowManualSelection: false,
				allowManualDeselection: false,
				dragEventThrottle: 0,
				pointerDistance: polygonEditPointerDistance,
				cursors: { pointerOverFeature: 'grab', pointerOverCoordinate: 'grab', dragStart: 'grabbing', dragEnd: 'grab' },
				styles: {
					selectedPolygonColor: accent, selectedPolygonFillOpacity: 0.42,
					selectedPolygonOutlineColor: accent, selectedPolygonOutlineWidth: 2,
					selectionPointColor: accent, selectionPointOutlineColor: outline,
					selectionPointWidth: 6, selectionPointOutlineWidth: 2
				}
			})
		]
	});

	draw.on('finish', (id, { action }) => {
		const feature = draw.getSnapshotFeature(id);
		if (!feature) return;
		const { geometry, properties } = feature;
		if (action === 'draw' && (geometry.type === 'LineString' || geometry.type === 'Polygon')) onFinish(geometry);
		if ((action === 'dragFeature' || action === 'dragCoordinate') && geometry.type === 'Polygon' && typeof properties.zoneId === 'string') {
			onEditPolygon(properties.zoneId, geometry);
		}
	});
	draw.start();
	return draw;
}

export function selectEditablePolygon(draw: TerraDraw, zone: Zone) {
	const id = draw.getFeatureId();
	const [result] = draw.addFeatures([{
		type: 'Feature',
		id,
		properties: { mode: editablePolygonMode, zoneId: zone.id },
		geometry: { type: 'Polygon', coordinates: [zone.boundary.map((point) => [...point])] }
	}]);
	if (!result?.valid) return false;
	draw.selectFeature(id);
	return true;
}

export function isPolygonEditTarget(draw: TerraDraw, event: MouseEvent) {
	return draw.getFeaturesAtPointerEvent(event, {
		pointerDistance: polygonEditPointerDistance,
		ignoreSelectFeatures: false
	}).length > 0;
}
