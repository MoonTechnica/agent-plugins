# Godot 4.5.1 practices that generated games most often get wrong

For a new game, a review or a small fix, read the sections that apply to the changed behavior. Use the [4.5 chapter map](official-engine.md) for the trade-offs and the pinned 4.5.1 class reference for signatures. The starter layout, Host and export rules are TOKOYO conventions. Choose a design that fits the game. For touch controls see `$game-controls` references/godot-input.md.

## Scenes and references

- Author reusable entities, stable UI, layout, groups and connections in `.tscn` scenes so they can be inspected. For dynamic content such as bullets or generated tiles, instance a `PackedScene` or create nodes in code. Prefer a typed `RefCounted` for logic with no tree lifecycle, a `Resource` for reusable Inspector data, and a `Node` for behavior that participates in the scene tree.
- Reference scene nodes with typed `@onready var x: Label = %Name` (set `unique_name_in_owner = true` in the `.tscn`) or `$Child`. Wire signals in the scene's `[connection]` lines or in `_ready()` to **named methods**; avoid long anonymous lambdas.
- The starter (`main.tscn` / `main.gd`) is the reference shape: scene nodes + typed script + timers for periodic work (`Timer` nodes instead of `elapsed` counters in `_process`).
- Design scenes without outside dependencies; the parent injects what a child needs. Children notify parents with signals; parents call children directly. Siblings never reach each other; their common ancestor mediates. Avoid `get_parent().get_parent()`, absolute `/root/...` paths and `current_scene.$Player`; inject references at spawn time or use groups (`get_tree().get_first_node_in_group(&"player")`).
- Keep the starter's platform autoloads in their existing order. Scope gameplay state to its owning scene. Add an autoload only for a service whose lifetime really spans scene changes. A static field also shares state across instances.
- A parent enters the tree before its children, but its `_ready()` runs after theirs. Supply dependencies needed by a spawned child's `_ready()` before `add_child()`. If a child reports its initial state in `_ready()`, connect in the scene or before insertion, or query that state when the parent is ready.
- `%UniqueName` works only inside the same owner (saved scene). Nodes created in code have no owner: keep them in typed variables.
- Resources loaded from the same path are normally shared. Keep mutable stats such as HP on the instance, or use `resource_local_to_scene` before instantiation. A shallow `duplicate()` still shares nested data. Spawn two instances and change one to verify the other stays independent.

## Types

- Type declarations, arguments, returns and collections (`Array[Enemy]`, `Dictionary[String, int]`; nested typed collections are not allowed). Set `debug/gdscript/warnings/untyped_declaration=1` (warn) in new projects.
- For object casts, `x as T` yields `null` on mismatch. Check with `is` at JSON and Host boundaries. Narrow a `Variant` to a known type before accessing its fields.

## Frame loop, movement and smoothness

- Movement, collisions and rules run in `_physics_process`; visual-only follow and UI in `_process`.
- `move_and_slide()` takes no arguments and applies the physics delta itself: set `velocity = direction * speed`, accelerate with `velocity = velocity.move_toward(target, accel * delta)`. Never multiply velocity by `delta` before `move_and_slide()`.
- Top-down `CharacterBody2D`: `motion_mode = MOTION_MODE_FLOATING` (the default GROUNDED mode assumes a floor and slows on walls).
- Keep the starter's `physics/common/physics_interpolation=true`. Update interpolated world transforms, including ancestors, on physics ticks. Use physics callbacks for world tweens and animations that drive those transforms. After setting the new transform for a teleport, spawn or pool reuse, call `reset_physics_interpolation()`. Check for a streak on the first frame. Temporarily lowering the physics tick rate in a test copy makes jitter easier to spot. Restore the starter's 60 ticks for delivery.
- When using `NavigationAgent2D/3D`, wait for the navigation map to synchronize before the first path query. Check `is_navigation_finished()` early, then call `get_next_path_position()` once per physics tick while following a path. Refresh the target when it changes enough to need a new path.

## Input, pause and resume

- Use `_unhandled_input` for gameplay events that UI should consume first. Global `Input` polling still sees handled events. Gate it while a modal owns input. Reserve built-in `ui_*` actions for menus. Give a visible button focus on open and restore focus on return. Test a menu press over the game with touch and keyboard.
- For a local pause use `SceneTree.paused` and a pause menu that can still process. Signals still run, and `SceneTree.create_timer()` defaults to running during pause. Use `get_tree().create_timer(seconds, false, true)` for a one-shot delay that pauses and ticks with physics. Clear held touch state on focus loss. See `$game-screen-layout` §6.
- Host pause is a separate signal. Gate local game input and saves with `TokoyoApp.is_paused()`. Keep receiving authoritative state in an online match. Test pause with an action held and a save pending, then resume and confirm there is no stale move, duplicate award or overwritten progress.

## Juice with engine features

- Shared tween helpers and timing constants: `$game-motion` assets/motion.gd (copy to `res://motion.gd`).
- AnimationTree: transition `xfade_time` and OneShot `fadein_time`/`fadeout_time` default to 0 (poses snap) — always set them; `BlendSpace1D.sync` defaults to false. Godot 4.5.1 has no `TwoBoneIK3D` (added in 4.6) and `SkeletonIK3D` is deprecated; see `$game-motion` references/3d-animation.md.
- Tweens: `create_tween()` is bound to the node. Keep the tween in a variable and `kill()` the previous one before tweening the same property again. Menu animations during pause need `set_pause_mode(Tween.TWEEN_PAUSE_PROCESS)`.
- Hit-stop: set `Engine.time_scale` low (e.g. `0.05`, never `0`) for the stop and restore it with `get_tree().create_timer(seconds, true, false, true)` (the last argument ignores time scale). Time scale does not slow audio. UI tweens use `set_ignore_time_scale(true)`. In crowded fights stop only the two involved bodies instead. Never stop an authoritative online tick.
- Screen shake: shake `Camera2D.offset` (it may pass the limits), never `position` (fights smoothing and limits). Trauma 0–1 decays over 0.1–0.3 s; displacement = trauma² × a few to ~15 logical px; directional shake for directional events; a settings switch turns it off.
- Camera2D: `position_smoothing_enabled` with moderate speed, `drag_*` margins as a camera window, `offset` for lookahead toward movement, `limit_*` at world edges; decide what happens when the visible area (`expand` stretch) is larger than the world.
- One-shot particles: `one_shot` + `emitting=true` does not restart while particles live; call `restart()` or pool several emitters. `GPUParticles2D.emit_particle` is unavailable in Compatibility.
- `Timer` defaults to idle processing; gameplay timers use physics processing or a countdown inside `_physics_process`. After `await get_tree().create_timer(t).timeout`, check `is_instance_valid(self)`.

## Audio

- `AudioStreamPlayer.max_polyphony` defaults to 1: repeated sounds cut each other. Use 4–8 for shots, steps and pickups.
- Vary repeated sounds: set `pitch_scale = randf_range(0.92, 1.08)` before `play()` (works with Web sample playback). `AudioStreamRandomizer` under Web sample playback is *(unverified)*.
- Web defaults to sample playback: bus effects (reverb, filters), Doppler and generated streams do not play there. Don't rely on them for essential feedback. Forcing stream playback adds latency and crackling.
- Separate SFX and BGM buses with independent mute settings; start audio only after the first player input.

## Lifetime and performance

- `queue_free()` frees at the end of the frame and is safe to call repeatedly; check stale references with `is_instance_valid()`. Avoid `free()` inside physics callbacks.
- Share meshes/textures/materials/`PackedScene` with `preload`/`const`. Pool bullets/particles only after measuring; reset interpolation when reusing.
- Single-threaded WASM is slower than native and mobile GPUs are small: measure the affected scene (`$game-design` references/performance-risk.md) before and after.

## UI and text

- HUD lives under a `CanvasLayer` (layer ≥ 1). Full-screen `Control`, `ColorRect`, `Panel` and `PanelContainer` default to `MOUSE_FILTER_STOP` and swallow touches before `_unhandled_input`: set HUD roots, backgrounds and decoration to `MOUSE_FILTER_IGNORE`.
- `ThemeDB.fallback_font_size` is 16, about 9 pt on a phone at the 720 base. Put one project theme (`gui/theme/custom`) with `default_font_size` 28–32 for body text (≈ 16–17 pt); don't override every Label.
- **Bundle fonts for every script the game uses.** Web cannot fall back to system fonts, so Japanese text renders as missing glyphs without one; the restricted native runtime only reads `res://` *(system fallback unverified)*. Choose an OFL font that covers the text, set it in the theme and credit it in the listing. Check actual lines, names, numbers and text direction in each language.
  - The starter already ships M PLUS Rounded 1c Bold (OFL) as `theme.tres`'s `default_font`. Keep it for Japanese. For pixel art with suitable coverage swap to DotGothic16 from `$game-ux` (`<kit>/skills/game-ux/assets/fonts/dotgothic16/`, with its `OFL.txt`) and delete the unused M PLUS folder (`$game-ux` §3). `kit build` refuses Japanese text without a Japanese default font. If neither covers the script or fits the art, the stock asset tools do not serve additional fonts. Locally, take one weight of an OFL font from the `google/fonts` repository at a fixed commit (`https://raw.githubusercontent.com/google/fonts/<commit>/ofl/<family>/<File>.ttf`), put it with that family's `OFL.txt` under `godot/assets/fonts/` (Git LFS), and record family, commit and licence in `design/asset-manifest.md`. Prefer one compact weight (pixel or rounded families are 1–3 MB); a full variable Noto CJK adds tens of MB to the initial download.- MSDF fonts suit large animated numbers; normal rasterization keeps small body text sharp.
- `canvas_items` + `expand` maps the short side to 720, so UI and touch controls grow physically on tablets. Check a tablet surface if the layout depends on finger size.

## Keep the game portable (desktop and other storefronts later)

A game that proves itself here may later ship as a desktop build. Keep that door open at no cost:

- **Talk to the platform only through the `TokoyoApp` facades** (`save`, `documents`, `leaderboard`, `stats`, `commerce`, `ai`, `ui`, `TokoyoSpace`). Never call `JavaScriptBridge`, the Host's JSON ops or any Web-only API from gameplay code; a facade can later be backed by another service, a raw bridge call cannot.
- **Handle `RUNTIME_UNSUPPORTED`** from every facade call and keep the game playable without it (a score that cannot be submitted, a purchase that is unavailable). `tokoyo_local.gd` shows what a run without the Host looks like.
- **Every action works with keyboard/mouse and a gamepad, not only touch.** Define actions in the InputMap (`project.godot`) and read them with `Input`; keep the touch stick and buttons as an additional layer.
- **No platform-only assumptions in rules or scenes**: use the viewport size rather than a fixed phone resolution, and gate nothing but presentation on `OS.has_feature("web")`.
- **Keep the app identity current**: set `config/name` to the game's title, bump `config/version` with releases and replace `icon.svg` with the game's icon. The starter ships Windows, macOS and Linux export presets (all exclude the editor plugin); the service builds Web and the native pack, so those presets stay unused until a desktop release is wanted.
