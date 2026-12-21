# Implement and verify a Godot game in this service

Use the official references linked in `official-engine.md` for engine behavior, and the parent skill for service contracts. This is an integration workflow, not an alternative engine manual.

## Adapt the existing project

Inspect `project.godot`, main scene, attached scripts, autoloads, imported resources and current gameplay before changing them. Start new Godot games from the shared sample. Keep scene node paths and resource references consistent with the saved `.tscn`/`.tres` files and preserve source `.uid` files. The engine's import step detects broken resources and missing scripts.

Use reusable scenes/resources for entities that share behavior or tuning. Keep UI, world simulation and platform adapters separate enough to test them independently. Avoid a global autoload for every object; use explicit references and signals where scene relationships call for them. Reuse the provided platform autoload instead of embedding service operations in gameplay scripts.

## Scene-scoped service Editor

The creation screen uses the official Web Editor with a service plugin, not a fork of Godot. The browser receives the selected scene's dependencies plus required project settings, Autoloads and global script classes. Other scenes' assets are not assumed to exist locally. Keep external references and source `.uid`/`.import` settings valid; the service prepares/imports dependencies before exposing changed scenes. Ordinary runtime `_ready()` code is not executed as an editor scene: use the game Preview for runtime-generated visuals rather than adding `@tool` indiscriminately.

The browser's observation Editor uses the official 4.5.2 patch release to avoid the 4.5.1 image-import deadlock. Game generation, exports and playable Web/native runtimes remain pinned to 4.5.1; this viewer patch is not permission to upgrade game APIs or the build toolchain.

For resource paths built from variables, configuration, or directory enumeration, maintain `godot/godot-editor.json` in the game repository. Paths are canonical relative paths inside the Godot root, without `res://`, wildcards, `..`, or hidden components. List shared boot resources under `resources` and scene-specific resources under `scenes`:

```json
{
  "resources": ["data/item-catalog.json"],
  "scenes": {
    "scenes/forest.tscn": ["textures/forest/day.png", "textures/forest/night.png"]
  }
}
```

Update these lists when computed resource paths change. Include the complete finite set required by the relevant scene; do not list every asset as a workaround. The declaration controls editor source staging, not game export inclusion or filesystem permissions. Static discovery cannot guarantee arbitrary computed `load()` or `FileAccess` paths. Missing references remain visible errors; authors can select additional resources in the creation screen while correcting the declaration.

The service may replace the editor iframe when changing scenes or removing no-longer-needed resources to release its previous runtime. It restores bounded view/selection state where possible. Edits made directly in this viewer are not written back to the game's source; AI and the normal source workflow remain authoritative.

Use typed arguments/return values and typed collections where their values are known. JSON and optional JavaScript interfaces remain dynamic: validate their types before reading or casting. Do not infer a static type from an arbitrary `Variant` and assume it is safe. Check node/resource existence and report failures rather than silently disabling gameplay.

Physics movement belongs in `_physics_process`; visual interpolation and UI updates may use `_process`. Apply `delta` to rates, but follow the documented movement API rather than multiplying velocity twice. Keep screen-touch and mouse handling from counting emulated mouse events twice.

## Make rendering decisions from evidence

Measure the affected scene before optimizing and repeat under the same viewport, quality and runtime. Identify CPU, GPU, loading or memory pressure first. Share reusable meshes/materials, avoid allocating textures or rebuilding unchanged UI every frame, and release owned resources/stream listeners on exit.

Use MultiMesh for many compatible repeated instances when draw-call reduction is relevant. It changes culling behavior: divide large worlds into suitable groups instead of putting the entire world into one instance collection. Choose camera framing, lighting, shadows, transparency and texture sizes for the actual mobile workload. Do not impose an arbitrary low-quality preset on every game.

## Service facades and development commands

`TokoyoApp.documents`, `.leaderboard`, `.ai`, `.commerce`, `.ui` and `.debug` wrap the Platform SDK over the same channel on Web and native (see the parent skill's table). Keep service calls in a thin adapter layer or the scene that owns the feature, not scattered through gameplay scripts, and treat every callback failure code as a visible state: a failed save, submit or purchase must not look successful. Streamed AI text arrives through `TokoyoApp.ai.token` and must be bounded on screen; cancel the request when the player leaves the conversation.

For commerce, call `TokoyoApp.commerce.request_purchase(product_id, callback)` and use the shared Host flow. It owns confirmation, purchase keys, concurrent-click handling and recovery of unresolved operations across Launch replacement; do not implement those in gameplay. Restore rights from paginated `commerce.list_purchases`, including prior public versions. Match durable goods by `entitlement_id`, never by name or price. Only `available` grants use; `refunded` and `refund_pending` must not unlock benefits. A receipt proves payment, not that a consumable remains unused. Call `consume_purchase(receipt_id, callback)` before applying its effect: the SDK uses the receipt ID as the stable consumption key, so the game does not create or persist another operation UUID. The server consume ledger is authoritative; a missing save must not recreate consumed goods. Use each receipt ID as the game effect's idempotency key. For irreversible server-side rewards, consume and reward must share one server transaction; independent save writes are not an atomic reward guarantee. Do not implement coin deduction, prices, seller allocations or cash withdrawals in gameplay code: the trusted Host and Platform own those operations.

For development commands, put the menu and handlers in `godot/dev/` (entry `res://dev/dev.tscn`, mounted from the development pack only on a development launch); there, read `TokoyoApp.debug.launch`, register the catalog commands, answer each `command` signal with `complete`, then call `ready`. The headless `scripts/godot/facade-smoke.gd` in the service repository exercises this contract without a network; in a game repository, run the development launch from the creation screen and confirm that a command actually changes the running game.

## Parse, build and run

Start with an observable check or reproduce the failure. Run the profile's `kit build`. It imports a clean copy, loads game scripts as resources in the project context and checks Godot diagnostics during import and export. The temporary scene includes scripts outside the startup scene, including region and development scripts. It skips hidden paths, `.gdignore` folders and `addons/`. Keep your assets and scripts outside ignored folders. Treat a reported script error or missing resource as a failed build even if Godot exits with 0.

Use `godot --headless --path <game>/godot --script res://path.gd --check-only` only for a standalone script. This mode can report a valid autoload such as `TokoyoApp` as unknown. Check scripts with autoload dependencies in their project. For custom headless tests, bound the run with `--quit-after`, require a positive result and inspect the log. Exercise scene wiring and delayed loads in the running game.

The hosted profile supplies the fixed SDK/Kit dependencies. Copying the starter to an arbitrary local directory does not install them: resolve the same pinned dependencies through the normal profile setup before building. In the service repository, use `devenv shell -- godot-exec <editor arguments>` and `devenv shell -- godot-build <game directory>`; the latter still requires the game's Kit dependencies to resolve. Do not install an unrelated latest SDK or editor to work around module resolution.

Run the game's affected path with the service Shell, including start/menu, input, pause/resume and any device permission allow/deny/stop path. Verify that the declared orientation stays fixed during play and preview, including after a physical turn or browser resize. When a native host contract changes, verify the rebuilt native client as well as Web. Check camera images, touch targets and visual quality on screen.

Recheck the changed behavior and its most likely failure path in the target runtime. For example, restart a scene twice to detect stale signals, or resume with a pending save and a held control. Inspect logs and exports for missing assets, invalid node paths and unsupported operations. Report the artifact/version, runtime, observed result and any untested devices or scenarios. A passing build alone establishes neither visual quality nor playability.
