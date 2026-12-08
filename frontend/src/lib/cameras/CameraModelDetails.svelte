<script lang="ts">
	import { formatMeasurement, type CameraModelDetails } from './catalog';

	let { model }: { model: CameraModelDetails } = $props();

	function range(min: string | undefined, max: string | undefined, unit: string) {
		if (min && max && Number(min) === Number(max)) return formatMeasurement(min, unit);
		if (min && max) return `${Number(min)}–${Number(max)} ${unit}`;
		if (min) return `From ${formatMeasurement(min, unit)}`;
		if (max) return `Up to ${formatMeasurement(max, unit)}`;
		return 'Not specified';
	}
</script>

<div class="grid gap-4 sm:grid-cols-2">
	<section class="rounded-2xl border border-ui-border-default bg-ui-bg-elevated p-5">
		<h2 class="mb-3 text-lg font-bold">Sensor and resolution</h2>
		<dl class="grid gap-3">
			<div><dt>Sensor size</dt><dd>{model.sensor_size || 'Not specified'}</dd></div>
			<div><dt>Resolution</dt><dd>{formatMeasurement(model.resolution_mp, 'MP')} · {model.resolution_x} × {model.resolution_y} px</dd></div>
		</dl>
	</section>
	<section class="rounded-2xl border border-ui-border-default bg-ui-bg-elevated p-5">
		<h2 class="mb-3 text-lg font-bold">Lens and focal length</h2>
		<dl><div><dt>Focal length</dt><dd>{range(model.focal_length_min_mm, model.focal_length_max_mm, 'mm')}</dd></div></dl>
	</section>
	<section class="rounded-2xl border border-ui-border-default bg-ui-bg-elevated p-5">
		<h2 class="mb-3 text-lg font-bold">Field of view</h2>
		<dl class="grid gap-3">
			<div><dt>Horizontal</dt><dd>{range(model.fov_horizontal_min_deg, model.fov_horizontal_max_deg, '°')}</dd></div>
			<div><dt>Vertical</dt><dd>{range(model.fov_vertical_min_deg, model.fov_vertical_max_deg, '°')}</dd></div>
		</dl>
	</section>
	<section class="rounded-2xl border border-ui-border-default bg-ui-bg-elevated p-5">
		<h2 class="mb-3 text-lg font-bold">Infrared range</h2>
		<dl><div><dt>IR range</dt><dd>{range(model.ir_range_min_m, model.ir_range_max_m, 'm')}</dd></div></dl>
	</section>
</div>

<style>
	dt { color: var(--color-text-secondary); font-size: .875rem; }
	dd { margin-top: 3px; overflow-wrap: anywhere; }
</style>
