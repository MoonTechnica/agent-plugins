---
name: opusia
description: Start here for any Opusia work. Opusia produces short films, teasers, trailers, animation, music videos and edited footage (script, design sheets, storyboards, video, audio, final render) through the Opusia MCP server. Read this before using any Opusia tool.
---

# Opusia

Opusia is a studio you drive through its MCP server (`opusia`). The project data lives there; this
folder is only scratch space.

## First steps (every session)

1. **Check the connection.** If Opusia tools are missing in Codex, check `codex mcp get opusia`.
   If the server is missing, install `opusia-creator@moon-technica`. If the server requires authorization, use
   `codex mcp login opusia` and finish in the browser. Start a new Codex session after setup and confirm
   `list_projects` works before beginning production. In Claude Code, check `/mcp` for
   `plugin:opusia-creator:opusia` and approve the login if requested.
2. **Pick the project.** `list_projects`. If the person has none, or wants a new one, ask for a name and call
   `create_project` (it also makes the first timeline; it goes to their personal organization unless they name a team).
3. **Start a conversation.** `start_session(project_id, title, engine)` — `engine` is `claude` in Claude Code and
   `codex` in Codex. It returns a `session_id` and the project's `directives`.
   To continue earlier work, `resume_session(session_id)`. Share `https://opusia.app/projects/<project_id>?thread=<session_id>`
   and the timeline name so the team can open the work while you are editing.
4. **Pass `session_id`** to every tool that accepts it, including editing, uploads, checks, and exports.
   The work is recorded in that conversation and shows up in Opusia.
5. **Read the `directives` and follow them.** They are what the person told this project to do, in their own words
   (for example "draw images in my local ComfyUI, never with credits"). `get_project_directives` re-reads them.
6. **Read `references/operating-rules.md`** and the `director` skill, then the skill for each stage.
   Use the external-plugin steps below wherever the shared skills assume an in-app worker.
   Carry out those production stages in this session.

## Nothing you make stays on this machine

Opusia is where the work lives: the team sees it there, versions and lineage are kept there, and later stages can
only use what is there. A result left in this folder does not exist for the person.

- **Put every result into Opusia in the turn you make it, drafts and trials included.** Text (script, storyboard, timeline HTML, comic name) goes through its tool (`put_document`, `put_composition_bundle`, the comic tools). Images, video, audio, GLBs and exports go through `create_upload_ticket` → PUT → `register_upload` (`complete_local_generation` for an image you drew). **Keep downloads and intermediates in `tmp/`,** and move a result there once registered. A check sends you back for media left outside it when a turn ends, but look yourself: in Codex it runs only after the person allows it.
- **Uploading is half of it: place it where it belongs.** Pass `source_asset_id` when it came from an existing asset and `folder` for its place in the library, then confirm it on its slot, board, scene or canvas, or put it on its timeline clip. `../director/references/delivery.md` §0.5 lists the place for each kind of result.
- **The deliverable is the Opusia timeline.** Local tools work on one asset at a time; assemble the cut only with the timeline tools. Never join or export the finished video outside Opusia (no ffmpeg concat into a final MP4, no `npx hyperframes render`): the only export is `render_composition`.
- **Before you end a turn, take stock of this folder.** Each file you made is either registered and placed (say its asset id and where it opens) or an intermediate you name as discarded. Never report work as done while a result exists only here, and never hand over a local path as the deliverable.

## Build the work in Studio as you go
- All video formats default to "No background music" in generated footage. Keep voices, effects and ambience as directed. Bind music separately. For music transitions or abrupt audio cuts, read `../audio-engineer/references/music-transitions.md`.
- For manga or Webtoon, read manga-creation and its references/agent-workflow.md. Use comic episode and balloon tools
  for the saved name and lettering, and apply_comic_artwork for registered candidate images. Use the bundled comic CLI
  to render the name reference, proof the saved episode, and export PDF/EPUB or CANVAS images/reader HTML.
  For a manga spread, start with manga-creation/assets/spread-starter.html. Save both page numbers in one sheet in
  right-to-left order. Review the right page, left page, and full spread before saving. To adopt one image across
  both pages, call apply_comic_artwork with either page number and spread=true. Complete the comic deliverable in this workflow. The timeline/render instructions below apply to video.
- For narrative, animation and trailer work, follow `../director/references/animatic.md` even on short tests. Lock character references and boards, play a timed animatic (Vコン) before Draft, then verify actual shot inputs. Reuse source frames and a rough cut for existing footage.
- For a teaser, trailer, reveal, 特報 or 本予告, read `../genre-playbook/references/trailers.md` and, for speech, `../genre-playbook/references/trailer-voice.md` before scripting. For title cards or overlays, use `../genre-playbook/references/trailer-titles.md`.
- For a mini-anime / short anime / puppet (cut-out) dialogue piece, follow director §1.5 and director/references/other-formats.md
  §1.5 (K1–K7), with genre-playbook/references/mini-anime.md for tempo, poses, framing, sound and fights. Draw each puppet's
  standing art full-body, head to feet (art-director/references/puppets.md §2), and give every location a full-body wide shot.
  Show defining actions and any skill used later as still action inserts early on, and stage every climax (a fight, a reveal, a
  confession, a punchline) as setup, build-up, one-frame change, hold and reaction, with a fight shown as one decisive blow
  (mini-anime.md §2.1, §8; film-grammar/references/climax-staging.md). **Faces carry this format:** ten core expressions per main
  character (puppets.md §5.1), a face for speaker and listener on every line (mini-anime.md §3.1), and no `expression_gaps` /
  `face_gaps` left in tool replies. Build each scene as a motion (previz) scene with puppets, draw new poses with one
  `nano-banana-3` image_edit (`background: transparent`; puppets.md §5.2.1), place it with `place_previz_clip`, and put BGM,
  one ambience bed per location and a sound effect for each on-screen action on their own audio tracks with `place_asset_clip`.
  Check puppets with `render_previz_scene` + `get_asset_frames` (a local `hyperframes snapshot` does not show puppets).
- For a video request, select the target timeline or use `start_timeline`. Save scene order and timing with
  `plan_scenes` **before generating**. Place video scenes with `apply_scene_proposal`. For still-led pieces, save image
  placeholders with `put_composition_bundle` and bind the images to those variables as they are adopted. Reuse the
  timeline if it already exists. For proposal-only requests use `propose_scenes`; a lane request has reserved placement.
- For an illustrated or Vocaloid-style PV, read `../genre-playbook/references/illustration-mv-3d.md` to choose the
  treatment. For animation compositing, read `../compositor/references/animation-compositing.md` before choosing
  effects. Use `references/motion-workflow.md` to save editable Motion and place live references on the target timeline.
- Use `create_canvas_nodes` to reserve the generation target. Keep candidates on the canvas, and bind the adopted
  asset or canvas to the intended timeline clip. Use `place_asset_clip` to insert a registered image, video, or audio
  into an empty range. Keep one `operation_id` per insertion and reuse it when retrying. Scene video slots take video.
  For a standalone asset request, stop after saving and placing the requested asset.
- **Show what you made with `share_asset(asset_id, note, session_id)`.** Each finished image, video, audio or export
  goes into this conversation in Opusia. Tell the person the returned `url`; it opens this conversation in Opusia.
  Do not fetch a signed asset URL or download the file just to show it. Without `session_id`, `share_asset` is refused.
- After each scene or meaningful edit, save it in Opusia. Save captions, titles, audio and transitions as editable
  HyperFrames layers. Read the current `head_seq` before replacing a bundle and preserve team edits.
- On an export request, check the saved composition with HyperFrames, `record_check` for the same `head_seq`, and call
  `render_composition` with `session_id` and `executor: "desktop"` in local Codex. Use the same executor for
  `render_scene_motion`. If a queued export is unclaimed, ask the person to open the Opusia desktop app on the same Opusia account.
  For a local previz export, place the previz layer on a composition and export that composition through Opusia.
  Choose cloud export only when the person explicitly requests it. Desktop export can also save to the cloud project.
  Track `get_render_status` and use `../director/references/delivery.md` §6 to verify the saved Motion reference and
  registered output as requested. Share the registered output with `share_asset` using the external session ID.
- **After the export, have the deliverable reviewed, then report it** (`../director/references/closing-the-loop.md` §3.1): `open_work` with `role: "reviewer"`, then one subagent with a fresh context judges it, then `report_deliverable`. You made it, so never judge it yourself. If you cannot start a subagent, open nothing and say the export is **review pending**.

## Local generation and credits

Only desktop ACP and Opusia plugin sessions can run local generative AI.
Server-side generation spends the person's credits. Do not spend them when a free route exists.

- **In Codex, use `image_gen` when there is no different image directive or request.** Call `start_local_generation` with the same spec you would
  give `generate_asset` / `generate_material_sheet`, draw from the returned prompt and references, upload the PNG
  with the returned `curl`, then `complete_local_generation`. The server refuses `generate_asset` for Codex.
  If you cannot draw it, `cancel_local_generation` to close the unfinished generation.
- **For images in local ComfyUI**, use `start_local_generation` with
  `renderer: "comfyui"` and the ComfyUI MCP (`comfy-mcp`). Use the brief's prompt, size and references, and capture the
  workflow's `prompt_id`. Fetch the intended PNG, PUT it with `upload.curl` and call `complete_local_generation` with
  that ticket and `comfyui_output: { prompt_id, output_index }` (zero-based index). Retry a lost completion response
  with the same path. If the PUT could not start because the ticket expired, get a fresh PNG ticket in the same
  project with `create_upload_ticket` and upload the same output, then complete the original derivation.
  If the ComfyUI tools are missing, tell the
  person how to register it (Claude Code: `claude mcp add`; Codex: `[mcp_servers]` in `config.toml`) and stop.
  If its tools fail with a refused connection, ComfyUI is not running: do not retry, tell the person.
- **For video or audio in local ComfyUI**, run the installed workflow on the person's machine. Bring the output
  into Opusia with `create_upload_ticket` → PUT → `register_upload`. Follow the `director` skill's
  `references/local-vs-server.md` to preview, confirm, and place the result in the existing project.
- **Never fall back to credits on your own** when the local route is unavailable. Tell the person and ask. Only if
  they agree, record their words with `record_project_directive` (`value: {route: "server"}`,
  `this_thread_only: true`) and repeat the call.

## Do not
- Drive the Opusia web UI (no browser automation or screen control). Everything the app does is an MCP tool; if a
  tool is missing or fails, say so and stop.
- Spend credits or change a person's standing instruction (directive) without their say.
- Ask the person to upload something you made: put it back with `create_upload_ticket` → the returned `curl` →
  `register_upload`.
