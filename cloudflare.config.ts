import { bindings, defineConfig } from "cf/config";

/**
 * Secret-like files were detected but not read or migrated: .dev.vars.example. Only `secrets.required` entries are migrated.
 * @see https://developers.cloudflare.com/workers/configuration/secrets/
 */

export default defineConfig({
	worker: {
		name: "grapevine",
		compatibilityDate: "2024-11-16",
		entrypoint: "src/worker.ts",
		env: {
			ACCESS_TEAM_DOMAIN: bindings.text("https://your-team.cloudflareaccess.com"),
			ACCESS_AUD: bindings.text("your-access-application-aud"),
			OWNER_EMAIL: bindings.text("you@example.com"),
			OWNER_USER_ID: bindings.text("11111111-1111-1111-1111-111111111111"),
			DB: bindings.d1({
				name: "grapevine-db",
				id: "your-database-id-here",
			}),
		},
	},
});
