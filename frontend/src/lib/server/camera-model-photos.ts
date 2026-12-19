import { CAMERA_MODEL_PHOTO_DIR } from '$app/env/private';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { cameraPhotoMaxBytes } from '#lib/cameras/photo.ts';
import { pool } from './db';

const directory = resolve(CAMERA_MODEL_PHOTO_DIR);
const maxRequestBytes = cameraPhotoMaxBytes + 64 * 1024;
const contentTypes = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' } as const;
type Extension = keyof typeof contentTypes;

function checkPhotoDirectory() {
	const relativeToStatic = relative(resolve('static'), directory);
	if (relativeToStatic !== '..' && !relativeToStatic.startsWith(`..${sep}`) && !isAbsolute(relativeToStatic)) {
		throw new Error('Camera photos must be stored outside the static directory.');
	}
}

function errno(cause: unknown, code: string) {
	return cause instanceof Error && 'code' in cause && cause.code === code;
}

export async function readCameraModelForm(request: Request) {
	if (Number(request.headers.get('content-length')) > maxRequestBytes) return null;
	if (!request.body) return request.formData();
	let bytes = 0;
	const body = request.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
		transform(chunk, controller) {
			bytes += chunk.byteLength;
			if (bytes > maxRequestBytes) controller.error(new Error('Camera form exceeds the upload limit'));
			else controller.enqueue(chunk);
		}
	}));
	try {
		return await new Response(body, { headers: request.headers }).formData();
	} catch (cause) {
		if (bytes > maxRequestBytes) return null;
		throw cause;
	}
}

function detectExtension(bytes: Buffer): Extension | null {
	if (bytes.length >= 45 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
		&& bytes.toString('ascii', 12, 16) === 'IHDR' && bytes.toString('ascii', bytes.length - 8, bytes.length - 4) === 'IEND') {
		return 'png';
	}
	if (bytes.length >= 12 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
		&& bytes.lastIndexOf(Buffer.from([0xff, 0xd9])) >= 10) {
		return 'jpg';
	}
	if (bytes.length >= 20 && bytes.toString('ascii', 0, 4) === 'RIFF'
		&& bytes.readUInt32LE(4) === bytes.length - 8 && bytes.toString('ascii', 8, 12) === 'WEBP'
		&& ['VP8 ', 'VP8L', 'VP8X'].includes(bytes.toString('ascii', 12, 16))) {
		return 'webp';
	}
	return null;
}

export async function validateCameraModelPhoto(entry: FormDataEntryValue | null) {
	if (entry === null || (entry instanceof File && !entry.name && !entry.size)) return {};
	if (!(entry instanceof File) || !entry.size || entry.size > cameraPhotoMaxBytes) {
		return { error: 'Choose a JPEG, PNG, or WebP photo up to 2 MiB.' };
	}
	const bytes = Buffer.from(await entry.arrayBuffer());
	const extension = detectExtension(bytes);
	if (!extension || (entry.type && entry.type !== 'application/octet-stream' && entry.type !== contentTypes[extension])) {
		return { error: 'This photo could not be read as JPEG, PNG, or WebP.' };
	}
	return { photo: { bytes, extension } };
}

export async function storeCameraModelPhoto(photo: { bytes: Buffer; extension: Extension }) {
	checkPhotoDirectory();
	const key = `camera-model-${randomUUID()}.${photo.extension}`;
	const path = join(directory, key);
	await mkdir(directory, { recursive: true });
	try {
		await writeFile(path, photo.bytes, { flag: 'wx', mode: 0o600, flush: true });
	} catch (cause) {
		if (!errno(cause, 'EEXIST')) await deleteCameraModelPhoto(key);
		throw cause;
	}
	return key;
}

function extensionForKey(key: string) {
	return /^camera-model-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/
		.exec(key)?.[1] as Extension | undefined;
}

export async function loadCameraModelPhoto(key: string) {
	const extension = extensionForKey(key);
	if (!extension) return null;
	try {
		return { bytes: await readFile(join(directory, key)), contentType: contentTypes[extension] };
	} catch (cause) {
		if (errno(cause, 'ENOENT')) return null;
		throw cause;
	}
}

export async function cleanUncommittedCameraModelPhoto(key: string) {
	try {
		const { rowCount } = await pool.query('SELECT 1 FROM camera_model WHERE photo_key = $1', [key]);
		if (!rowCount) await deleteCameraModelPhoto(key);
	} catch {
		// The commit result may be unknown. Keep the file if we cannot verify it is unused.
		console.error('Could not verify an uploaded camera photo reference for cleanup.');
	}
}

export async function deleteCameraModelPhoto(key: string) {
	if (!extensionForKey(key)) return;
	try {
		await unlink(join(directory, key));
	} catch (cause) {
		if (!errno(cause, 'ENOENT')) console.error('Could not remove an unused camera model photo.', key);
	}
}
