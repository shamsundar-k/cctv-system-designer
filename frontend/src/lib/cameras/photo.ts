export const genericCameraPhoto = '/images/cctv-camera.png';
export const cameraPhotoMaxBytes = 2 * 1024 * 1024;
export const cameraPhotoAccept = 'image/jpeg,image/png,image/webp';

export function cameraPhotoHref(modelId: string) {
	return `/camera-model-photos/${modelId}`;
}
