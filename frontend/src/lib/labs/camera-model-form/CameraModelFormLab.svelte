<script lang="ts">
	import CameraModelForm from '#lib/cameras/CameraModelForm.svelte';
	import { modelFields, type CameraMake, type ModelFields } from '#lib/cameras/fields.ts';

	const initialMakes = [
		{ id: '1', name: 'Aperture Cameras', is_active: true },
		{ id: '2', name: 'Harbour Optics', is_active: true }
	];
	const initialValues: ModelFields = {
		make_id: '1', model: 'AC-4', sensor_size: '1/2.8″',
		resolution_mp: '4', resolution_x: '2560', resolution_y: '1440',
		focal_length_min_mm: '2.8', focal_length_max_mm: '12',
		fov_horizontal_min_deg: '32', fov_horizontal_max_deg: '100',
		fov_vertical_min_deg: '18', fov_vertical_max_deg: '55'
	};
	let makes = $state<CameraMake[]>([...initialMakes]);
	let values = $state<ModelFields>({ ...initialValues });
	let makeName = $state('');
	let makeError = $state('');
	let makeMessage = $state('');
	let result = $state('');
	let resetCount = $state(0);

	function simulate(action: 'save' | 'addMake', data: FormData) {
		if (action === 'addMake') {
			makeName = String(data.get('make_name') ?? '').trim();
			makeError = '';
			makeMessage = '';
			if (!makeName || makeName.length > 150) {
				makeError = 'Enter a make name up to 150 characters.';
				return;
			}
			const existing = makes.find((make) => make.name.toLowerCase() === makeName.toLowerCase());
			const make = existing ?? { id: String(makes.length + 1), name: makeName, is_active: true };
			if (!existing) makes = [...makes, make];
			values = { ...Object.fromEntries(modelFields.map((field) => [field, String(data.get(field) ?? '')])), make_id: make.id };
			makeMessage = existing ? 'Existing make selected.' : 'Sample make added and selected.';
			makeName = '';
			return;
		}
		const photo = data.get('photo');
		const label = String(data.get('model') ?? '').trim();
		result = photo instanceof File && photo.size
			? `Simulated save for ${label} with photo ${photo.name}.`
			: `Simulated save for ${label} without a photo.`;
	}

	function reset() {
		makes = [...initialMakes];
		values = { ...initialValues };
		makeName = '';
		makeError = '';
		makeMessage = '';
		result = '';
		resetCount += 1;
	}
</script>

<div class="mx-auto mb-6 max-w-[980px] rounded-xl border border-ui-border-default bg-ui-bg-elevated p-4">
	<p>Try the form with sample data. Saves are simulated and refreshing or resetting clears your changes.</p>
	<button type="button" class="mt-2 min-h-10 font-bold text-ui-text-link hover:underline" onclick={reset}>Reset sample form</button>
	{#if result}<p class="mt-2 font-semibold" role="status">{result}</p>{/if}
</div>

{#key resetCount}
	<CameraModelForm {makes} edit={null} {values} {makeName} {makeError} {makeMessage} {simulate}
		query={new URLSearchParams()} back="/admin/lab" />
{/key}
