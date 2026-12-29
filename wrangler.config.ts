import { defineWranglerConfig } from "wrangler/experimental-config";

export default defineWranglerConfig({
	build: {
		command: "npx astro build",
		watchDir: [
			"src/web",
			"public",
		],
	},
	assetsDirectory: "./dist",
});
