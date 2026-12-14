export const PROJECT_MAP_STYLES = [
	{ id: 'basic', label: 'Basic' },
	{ id: 'dark-matter', label: 'Dark Matter' },
	{ id: 'osm-bright', label: 'OSM Bright' },
	{ id: 'positron', label: 'Positron' }
] as const;

export type ProjectMapStyle = (typeof PROJECT_MAP_STYLES)[number]['id'];
export const DEFAULT_PROJECT_MAP_STYLE: ProjectMapStyle = 'basic';

export function isProjectMapStyle(value: unknown): value is ProjectMapStyle {
	return PROJECT_MAP_STYLES.some(({ id }) => id === value);
}

export function projectMapStyleUrl(configuredStyle: string | undefined, mapStyle: ProjectMapStyle) {
	return configuredStyle?.replace(/[^/?#]+(?=[?#]|$)/, `${mapStyle}.json`);
}
