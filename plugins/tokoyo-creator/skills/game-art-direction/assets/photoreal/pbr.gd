extends SceneTree
## Creator-side tool, outside res://. Run --import before and after this script.
## -- res://floor.tres albedo=res://a.png normal_gl=res://n.png orm=res://arm.png [limit=256] [albedo_limit=512]
## Use normal_dx for DirectX normals. Alternative to orm: roughness=… [ao=…] [metallic=…].
## -- --imports-only <same map arguments> or -- --model res://prop.glb [limits]

const MAPS := ["albedo", "normal_gl", "normal_dx", "orm", "roughness", "ao", "metallic"]

var _limits: Dictionary[String, int] = {}
var _imports: Dictionary[String, ConfigFile] = {}
var _changed: Array[String] = []

func _initialize() -> void:
	quit(0 if _build(OS.get_cmdline_user_args()) else 1)

func _fail(reason: String) -> bool:
	printerr("pbr.gd: ", reason)
	return false

func _project_path(path: String) -> bool:
	return path.begins_with("res://") and path == path.simplify_path() and not path.contains("\\")

func _build(args: PackedStringArray) -> bool:
	if args.is_empty():
		return _fail("Supply a new res://…tres, --imports-only or --model res://…glb.")
	var output := args[0]
	var model := output == "--model"
	var paths: Dictionary[String, String] = {}
	for arg in args.slice(2 if model else 1):
		var pair := arg.split("=", true, 1)
		if pair.size() != 2:
			return _fail("Expected name=value: " + arg)
		if pair[0] in ["limit", "albedo_limit"]:
			var size := pair[1].to_int()
			if _limits.has(pair[0]) or not pair[1].is_valid_int() or size < 1 or size > 4096:
				return _fail("Specify each limit once in 1..4096: " + arg)
			_limits[pair[0]] = size
			continue
		if model or pair[0] not in MAPS or paths.has(pair[0]):
			return _fail("Unknown or duplicate map: " + arg)
		if not _project_path(pair[1]) or pair[1] in paths.values():
			return _fail("Use a distinct project texture for each map: " + arg)
		paths[pair[0]] = pair[1]

	if model:
		if not _model(args[1] if args.size() >= 2 else ""):
			return false
	elif not _surface(output, paths):
		return false

	# All paths, roles and shared settings have been checked before writing.
	for path in _changed:
		var config := _imports[path]
		# Params alone can leave a 2D .ctex cached. Keep UID and GLB generator metadata.
		if config.has_section("deps"):
			config.erase_section("deps")
		var result := config.save(path + ".import")
		if result != OK:
			return _fail("Cannot update %s.import: %s" % [path, error_string(result)])
	print("pbr.gd: prepared ", output, " (", _changed.size(), "/", _imports.size(), " changed). Run --import.")
	return true

func _surface(output: String, paths: Dictionary[String, String]) -> bool:
	if not paths.has("albedo") or paths.has("normal_gl") == paths.has("normal_dx"):
		return _fail("Supply albedo and exactly one normal_gl or normal_dx.")
	var has_separate_maps := paths.has("roughness") or paths.has("ao") or paths.has("metallic")
	if (paths.has("orm") and has_separate_maps) or (not paths.has("orm") and not paths.has("roughness")):
		return _fail("Use orm or roughness with optional ao / metallic.")
	var normal := "normal_gl" if paths.has("normal_gl") else "normal_dx"
	var textures: Dictionary[String, Texture2D] = {}
	for role in paths:
		var path := paths[role]
		if not _plan(path, role, paths[normal]):
			return false
		var texture := load(path) as Texture2D
		if texture == null:
			return _fail("Cannot load " + path)
		textures[role] = texture
	if output == "--imports-only":
		return true
	if not _project_path(output) or not output.ends_with(".tres") or FileAccess.file_exists(output):
		return _fail("Specify a new res://…tres. Refusing to overwrite " + output)
	var result := ResourceSaver.save(_material(textures, normal), output)
	if result != OK:
		return _fail("Cannot save %s: %s" % [output, error_string(result)])
	return true

# Use the bindings Godot actually imported, including multi-surface meshes and shared maps.
# Do not replace a model's materials, enable AO from an unknown R channel, or edit external images.
func _model(path: String) -> bool:
	if (not _project_path(path) or path.get_extension().to_lower() != "glb"
			or not FileAccess.file_exists(path + ".import")):
		return _fail("Expected an imported res://…glb. Run --import first.")
	var scene := load(path) as PackedScene
	if scene == null:
		return _fail("Cannot open " + path)
	var root_node := scene.instantiate()
	var meshes := root_node.find_children("*", "MeshInstance3D", true, false)
	if root_node is MeshInstance3D:
		meshes.append(root_node)
	var seen := {}
	for mesh: MeshInstance3D in meshes:
		if not mesh.mesh:
			continue
		for index in mesh.mesh.get_surface_count():
			var mat := mesh.get_active_material(index) as StandardMaterial3D
			if not mat or seen.has(mat):
				continue
			seen[mat] = true
			if not _model_material(mat):
				root_node.free()
				return false
	root_node.free()
	if _imports.is_empty():
		return _fail("No extracted PBR textures in " + path)
	return true

func _model_material(mat: StandardMaterial3D) -> bool:
	var normal := mat.normal_texture.resource_path if mat.normal_texture else ""
	var maps := {"albedo": mat.albedo_texture, "normal_gl": mat.normal_texture}
	if mat.roughness_texture:
		match mat.roughness_texture_channel:
			BaseMaterial3D.TEXTURE_CHANNEL_GREEN: maps["orm"] = mat.roughness_texture
			BaseMaterial3D.TEXTURE_CHANNEL_RED: maps["roughness"] = mat.roughness_texture
			_: return _fail("Unsupported roughness channel in " + mat.resource_name)
	if mat.metallic_texture != mat.roughness_texture:
		maps["metallic"] = mat.metallic_texture
	if mat.ao_texture != mat.roughness_texture:
		maps["ao"] = mat.ao_texture
	for role: String in maps:
		var texture := maps[role] as Texture2D
		if texture and not _plan(texture.resource_path, role, normal, true):
			return false
	return true

func _plan(path: String, role: String, normal_path: String, extracted := false) -> bool:
	var config := ConfigFile.new()
	if (not _project_path(path) or not FileAccess.file_exists(path)
			or config.load(path + ".import") != OK or config.get_value("remap", "importer", "") != "texture"):
		return _fail("Expected an imported 2D texture. Run --import first: " + path)
	if extracted and not config.has_section_key("remap", "generator_parameters"):
		return _fail("Not a GLB-extracted texture. Review manually: " + path)
	var original := config.encode_to_text()
	_configure(config, role, normal_path)
	var limit: int = _limits.get("limit", 0)
	if role == "albedo":
		limit = _limits.get("albedo_limit", limit)
	if limit > 0:
		config.set_value("params", "process/size_limit", limit)
	var prepared := config.encode_to_text()
	if _imports.has(path):
		if prepared != _imports[path].encode_to_text():
			return _fail("Conflicting settings for a shared texture: " + path)
		return true
	_imports[path] = config
	if prepared != original:
		_changed.append(path)
	return true

func _material(textures: Dictionary[String, Texture2D], normal: String) -> BaseMaterial3D:
	var material: BaseMaterial3D
	if textures.has("orm"):
		var packed := ORMMaterial3D.new()
		packed.orm_texture = textures.orm
		packed.ao_enabled = true
		material = packed
	else:
		var separate := StandardMaterial3D.new()
		separate.roughness_texture = textures.roughness
		if textures.has("ao"):
			separate.ao_enabled = true
			separate.ao_texture = textures.ao
		if textures.has("metallic"):
			separate.metallic = 1.0 # StandardMaterial3D multiplies the mask by this factor.
			separate.metallic_texture = textures.metallic
		material = separate
	material.albedo_texture = textures.albedo
	material.normal_enabled = true
	material.normal_texture = textures[normal]
	material.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	return material

func _configure(config: ConfigFile, role: String, normal_path: String) -> void:
	# ResourceImporterTexture 4.5.1 enums. Keep color on RGB, normal on RG.
	var is_normal := role in ["normal_gl", "normal_dx"]
	config.set_value("params", "compress/mode", 2) # VRAM Compressed
	config.set_value("params", "compress/high_quality", false) # S3TC / ETC2
	config.set_value("params", "detect_3d/compress_to", 0)
	config.set_value("params", "mipmaps/generate", true)
	config.set_value("params", "compress/normal_map", 1 if is_normal else 2)
	if is_normal:
		config.set_value("params", "process/channel_remap/green", 1) # No second flip via channel remap.
		config.set_value("params", "process/normal_map_invert_y", role == "normal_dx")
	var roughness_channel := 1
	if not normal_path.is_empty():
		if role == "orm": roughness_channel = 3
		if role == "roughness": roughness_channel = 2
	config.set_value("params", "roughness/mode", roughness_channel) # Green / Red / Disabled
	config.set_value("params", "roughness/src_normal", normal_path if roughness_channel > 1 else "")
