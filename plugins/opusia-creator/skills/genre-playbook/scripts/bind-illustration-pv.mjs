import { existsSync, readFileSync, realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";

const presetUrl = new URL("../assets/illustration-pv-dawn.json", import.meta.url);
const assetRoles = ["background", "character", "foreground", "glass"];
const lyricTargets = {
	opening: { glyph: "kanji-night", after: "night-tail" },
	voice: { glyph: "kanji-voice", after: "voice-tail" },
	journey: { glyph: "kanji-city", before: "city-left", after: "city-right" },
	closing: { glyph: "kanji-light", after: "light-tail" },
};
const uuid = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;
const graphemes = new Intl.Segmenter("ja", { granularity: "grapheme" });

function record(value, name) {
	if (!value || typeof value !== "object" || Array.isArray(value)) {
		throw new Error(`${name} must be a JSON object`);
	}
	return value;
}

/**
 * @param {{assets: Record<string, string>, lyrics?: Record<string, Record<string, string>>}} configuration
 */
export function bindIllustrationPv(configuration) {
	const { assets, lyrics = {} } = record(configuration, "Configuration");
	const assetIds = record(assets, "assets");
	for (const role of assetRoles) {
		if (typeof assetIds[role] !== "string" || !uuid.test(assetIds[role])) {
			throw new Error(`assets.${role} must be an Opusia asset UUID`);
		}
	}

	const doc = JSON.parse(readFileSync(presetUrl, "utf8"));
	for (const node of doc.nodes) {
		if (node.asset_id) node.asset_id = assetIds[node.asset_id.slice(1)];
	}

	for (const [line, overrides] of Object.entries(record(lyrics, "lyrics"))) {
		if (!Object.hasOwn(lyricTargets, line)) throw new Error(`Unknown lyrics line: ${line}`);
		for (const [part, value] of Object.entries(record(overrides, `lyrics.${line}`))) {
			const field = `lyrics.${line}.${part}`;
			const targets = lyricTargets[line];
			if (!Object.hasOwn(targets, part)) throw new Error(`Unknown field: ${field}`);
			const limit = part === "glyph" ? 1 : 6;
			if (
				typeof value !== "string" || !value.trim() || /[\r\n]/u.test(value) ||
				[...graphemes.segment(value)].length > limit
			) {
				throw new Error(`${field} must be a single line of 1 to ${limit} characters`);
			}

			if (part === "glyph") {
				const node = doc.nodes.find(({ id }) => id === targets[part]);
				node.text = node.label = value;
			} else {
				const layer = doc.layers.find(({ id }) => id === targets[part]);
				layer.text.content = layer.name = value;
			}
		}
	}
	return doc;
}

const invokedScript = process.argv[1];
if (
	invokedScript && existsSync(invokedScript) &&
	import.meta.url === pathToFileURL(realpathSync(invokedScript)).href
) {
	try {
		if (process.argv.length !== 3) {
			throw new Error("Usage: node bind-illustration-pv.mjs <bindings.json>");
		}
		const input = JSON.parse(readFileSync(process.argv[2], "utf8"));
		process.stdout.write(JSON.stringify(bindIllustrationPv(input), null, 2) + "\n");
	} catch (error) {
		process.stderr.write(`${error.message}\n`);
		process.exitCode = 1;
	}
}
