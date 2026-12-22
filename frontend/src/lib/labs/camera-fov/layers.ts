export const layerNames = {
	dimensions: 'Coverage dimensions',
	measure: 'Measure distance',
	axis: 'Optical axis'
};

export type Layers = Record<keyof typeof layerNames, boolean>;
export const defaultLayers: Layers = {
	dimensions: false, measure: true, axis: true
};
