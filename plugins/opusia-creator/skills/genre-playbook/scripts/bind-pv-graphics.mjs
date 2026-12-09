import { readFileSync, realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";

const treatments = ["impact", "lit-props"];
const uuid = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;
const graphemes = new Intl.Segmenter("ja", { granularity: "grapheme" });

function validateAssetId(value, field) {
	if (typeof value !== "string" || !uuid.test(value)) {
		throw new Error(`${field} must be an Opusia asset UUID`);
	}
}

function validateImage(image, field) {
	validateAssetId(image?.assetId, `${field}.assetId`);
	for (const axis of ["width", "height"]) {
		if (!Number.isSafeInteger(image[axis]) || image[axis] < 1) {
			throw new Error(`${field}.${axis} must be a positive pixel count`);
		}
	}
}

function bindImage(doc, role, cardId, image) {
	const source = doc.nodes.find((node) => node.asset_id === `@${role}`);
	source.asset_id = image.assetId;
	const card = doc.nodes.find((node) => node.card === cardId);
	card.size = [source.width, source.width * image.height / image.width];
	const layer = doc.layers.find((item) => item.id === `${cardId}-layer`);
	layer.html = layer.html
		.replaceAll(`@${role}Width`, String(image.width))
		.replaceAll(`@${role}Height`, String(image.height))
		.replaceAll(`@${role}`, image.assetId);
	return layer;
}

export function bindPvGraphics({ treatment, character, foreground, prop, lyric, glitch = false }) {
	if (!treatments.includes(treatment)) {
		throw new Error("treatment must be impact or lit-props");
	}
	validateImage(character, "character");
	const impact = treatment === "impact";
	if (!impact) {
		validateImage(foreground, "foreground");
		validateAssetId(prop, "prop");
	}
	if (typeof glitch !== "boolean" || (glitch && !impact)) {
		throw new Error("glitch is a boolean option for impact");
	}
	const glyphs = typeof lyric === "string"
		? Array.from(graphemes.segment(lyric.trim()), ({ segment }) => segment)
		: [];
	const limit = impact ? 5 : 24;
	if (glyphs.length < 1 || glyphs.length > limit || /[\r\n]/u.test(lyric)) {
		throw new Error(`lyric must be one line of 1 to ${limit} characters`);
	}
	const doc = JSON.parse(
		readFileSync(new URL(`../assets/pv-graphics-${treatment}.json`, import.meta.url), "utf8"),
	);
	const characterCard = `${impact ? "impact" : "lit"}-character-photography`;
	const characterLayer = bindImage(doc, "character", characterCard, character);

	if (impact) {
		const slots = doc.nodes.filter((node) => node.kind === "text");
		const selected = glyphs.length === 1
			? [slots[2]]
			: glyphs.map((_, index) => slots[Math.round(index * (slots.length - 1) / (glyphs.length - 1))]);
		for (const [index, slot] of selected.entries()) {
			slot.text = glyphs[index];
		}
		doc.nodes = doc.nodes.filter((node) => node.kind !== "text" || selected.includes(node));
		characterLayer.html = characterLayer.html.replace("@glitch", String(glitch));
		if (!glitch) {
			doc.layers = doc.layers.filter((layer) => layer.id !== "photography-signal");
			characterLayer.name = "撮影｜人物の色合わせ・黄の輪郭光";
		}
	} else {
		bindImage(doc, "foreground", "lit-foreground-photography", foreground);
		for (const node of doc.nodes.filter((item) => item.asset_id === "@prop")) node.asset_id = prop;
		doc.layers.find((layer) => layer.id === "final-line").text.content = lyric.trim();
	}
	return doc;
}

const invokedScript = process.argv[1];
if (invokedScript && import.meta.url === pathToFileURL(realpathSync(invokedScript)).href) {
	try {
		if (process.argv.length !== 3) {
			throw new Error("Usage: node bind-pv-graphics.mjs <bindings.json>");
		}
		const configuration = JSON.parse(readFileSync(process.argv[2], "utf8"));
		process.stdout.write(JSON.stringify(bindPvGraphics(configuration), null, 2) + "\n");
	} catch (error) {
		process.stderr.write(`${error.message}\n`);
		process.exitCode = 1;
	}
}
