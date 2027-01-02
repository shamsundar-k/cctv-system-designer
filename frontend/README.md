# sv

Everything you need to build a Svelte project, powered by [`sv`](https://github.com/sveltejs/cli).

## Creating a project

If you're seeing this, you've probably already done this step. Congrats!

```sh
# create a new project
npx sv create my-app
```

To recreate this project with the same configuration:

```sh
# recreate this project
pnpm dlx sv@1.1.1 create --template minimal --types ts --install pnpm cctv-system-designer
```

## Adding features

Add features to your project with `sv add`:

```sh
npx sv add
```

For example, to add Tailwind CSS:

```sh
npx sv add tailwindcss
```

## Developing

Once you've created a project and installed dependencies with `npm install` (or `pnpm install` or `yarn`), start a development server:

```sh
npm run dev

# or start the server and open the app in a new browser tab
npm run dev -- --open
```

## Building

To create a production version of your app:

```sh
npm run build
```

You can preview the production build with `npm run preview`.

> To deploy your app, you may need to install an [adapter](https://svelte.dev/docs/kit/adapters) for your target environment.

## Camera model photos

The consolidated `migrations/baseline.sql` includes support for camera model photos. Existing databases created before migration 013 need `migrations/013_add_camera_model_photo.sql` as part of their upgrade. The catalog and editor use a bundled generic CCTV image when the photo column, reference or file is missing. The server stores uploaded JPEG, PNG, and WebP files in `CAMERA_MODEL_PHOTO_DIR`, which defaults to `.camera-model-photos` relative to the server's working directory. Use a writable, persistent location outside public directories. Share the directory across app instances and back it up alongside PostgreSQL.

The image limit is 2 MiB. Set any platform, adapter, or reverse-proxy request limit to at least 3 MiB to allow for multipart form data. Serve the uploads through the app's authenticated photo route.
